package com.gregsky.compat.mixin;

import com.gregsky.compat.GregskyCompat;
import dev.ftb.mods.ftblibrary.snbt.SNBT;
import dev.ftb.mods.ftbquests.quest.Chapter;
import dev.ftb.mods.ftbquests.quest.Quest;
import dev.ftb.mods.ftbquests.quest.ServerQuestFile;
import dev.ftb.mods.ftbquests.quest.loot.RewardTable;
import dev.ftb.mods.ftbquests.quest.reward.Reward;
import dev.ftb.mods.ftbquests.quest.task.ItemTask;
import dev.ftb.mods.ftbquests.quest.task.Task;
import it.unimi.dsi.fastutil.longs.Long2ObjectOpenHashMap;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.TickTask;
import net.neoforged.fml.loading.FMLPaths;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.function.BiConsumer;

/**
 * In this pack FTB Quests' load doesn't apply all of a chapter file's data, although the file is correct: ~100 quests
 * come up with defaults (position 0,0, no dependencies, default size and shape, so they sit on the chapter's centre
 * quest), item tasks come up empty (clients show "Air"), and tasks and rewards come up with their type's defaults
 * (dimension tasks ask for the Nether, item rewards give one apple, XP rewards give 100). Root cause not found.
 * <p>
 * Two fixes. The dedicated server never writes quest definitions back to config/ftbquests/quests (team progress and
 * lang files still save), so those defaults can't be saved over the files. On the live server they had been, from
 * the first start on, and packwiz doesn't restore files while the pack hash is unchanged. Quests are edited in a
 * client instance and shipped with the pack, so nothing is lost. And one second after every server-side quest load
 * (startup and /ftbquests reload), every task and reward gets readData from its chapter file, and any quest whose
 * position doesn't match the file, or that has an empty item task, gets Quest#readData. Quest#readData clears and
 * re-resolves dependencies itself, and readData rebuilds tasks' and rewards' lists, so running it after load is safe.
 * Reward tables (config/ftbquests/quests/reward_tables) load broken the same way, which leaves pick-one rewards with
 * an empty choice screen, so each table also gets readData from its own file; RewardTable#readData rebuilds its
 * reward list too.
 */
@Mixin(value = ServerQuestFile.class, remap = false)
public abstract class FTBQRepairQuestsMixin {

    @Redirect(method = "saveNow()V", at = @At(value = "INVOKE",
            target = "Ldev/ftb/mods/ftbquests/quest/ServerQuestFile;writeDataFull(Ljava/nio/file/Path;Lnet/minecraft/core/HolderLookup$Provider;)V"))
    private void gregsky$skipQuestFileSave(ServerQuestFile file, Path folder, HolderLookup.Provider provider) {
        // ATM10+GT: never write quest definitions, in singleplayer too. With GT installed FTB loads ~120 item tasks
        // as Air and its first save wrote that over the shipped chapter files, which this repair then reads.
        GregskyCompat.LOGGER.info("[ftbq-repair] not writing quest files (in-game quest edits are lost on restart)");
    }

    @Inject(method = "load(ZZ)V", at = @At("TAIL"))
    private void gregsky$scheduleRepair(boolean a, boolean b, CallbackInfo ci) {
        ServerQuestFile file = (ServerQuestFile) (Object) this;
        MinecraftServer server = file.server;
        if (server == null) return;
        server.tell(new TickTask(server.getTickCount() + 20, () -> gregsky$repair(file, server)));
    }

    private static void gregsky$repair(ServerQuestFile file, MinecraftServer server) {
        Path dir = FMLPaths.CONFIGDIR.get().resolve("ftbquests/quests");
        HolderLookup.Provider provider = server.registryAccess();
        int quests = 0, tasks = 0, rewards = 0, stillEmpty = 0;
        for (Chapter chapter : file.getAllChapters()) {
            Long2ObjectOpenHashMap<CompoundTag> questTags = new Long2ObjectOpenHashMap<>();
            Long2ObjectOpenHashMap<CompoundTag> taskTags = new Long2ObjectOpenHashMap<>();
            Long2ObjectOpenHashMap<CompoundTag> rewardTags = new Long2ObjectOpenHashMap<>();
            // ATM10+GT: Chapter#getFilename is private in FTB Quests 2101.1.40; getPath() is "chapters/<file>.snbt"
            gregsky$readTags(dir.resolve(chapter.getPath().orElseThrow()), questTags, taskTags, rewardTags);
            for (Quest quest : chapter.getQuests()) {
                CompoundTag questTag = questTags.get(quest.id);
                boolean emptyTask = false;
                for (Task task : quest.getTasks()) {
                    if (task instanceof ItemTask itemTask && itemTask.getItemStack().isEmpty()) emptyTask = true;
                }
                if (questTag != null && (emptyTask || quest.getX() != questTag.getDouble("x") || quest.getY() != questTag.getDouble("y"))) {
                    quest.readData(questTag, provider);
                    quests++;
                }
                for (Task task : quest.getTasks()) {
                    CompoundTag tag = taskTags.get(task.id);
                    if (tag != null && gregsky$reread(tag, provider, task::writeData, task::readData)) tasks++;
                    if (task instanceof ItemTask itemTask && itemTask.getItemStack().isEmpty()) stillEmpty++;
                }
                for (Reward reward : quest.getRewards()) {
                    CompoundTag tag = rewardTags.get(reward.id);
                    if (tag != null && gregsky$reread(tag, provider, reward::writeData, reward::readData)) rewards++;
                }
            }
        }
        GregskyCompat.LOGGER.info("[ftbq-repair] re-read {} quests, {} tasks and {} rewards that differed from their chapter files ({} item tasks still empty)",
                quests, tasks, rewards, stillEmpty);


        int tables = 0;
        for (RewardTable table : file.getRewardTables()) {
            if (table.getPath().isEmpty()) continue;
            Path tableFile = dir.resolve(table.getPath().get());
            if (!Files.exists(tableFile)) continue;
            CompoundTag tag = SNBT.read(tableFile);
            if (tag != null && gregsky$reread(tag, provider, table::writeData, table::readData)) tables++;
        }
        if (tables > 0) file.refreshRewardTableRewardIDs();
        GregskyCompat.LOGGER.info("[ftbq-repair] re-read {} of {} reward tables that differed from their files",
                tables, file.getRewardTables().size());
    }

    /** Runs read on the file's tag and returns whether the object's data changed. */
    private static boolean gregsky$reread(CompoundTag tag, HolderLookup.Provider provider,
                                          BiConsumer<CompoundTag, HolderLookup.Provider> write,
                                          BiConsumer<CompoundTag, HolderLookup.Provider> read) {
        CompoundTag before = new CompoundTag();
        write.accept(before, provider);
        read.accept(tag, provider);
        CompoundTag after = new CompoundTag();
        write.accept(after, provider);
        return !before.equals(after);
    }

    private static void gregsky$readTags(Path chapterFile, Long2ObjectOpenHashMap<CompoundTag> questTags,
                                         Long2ObjectOpenHashMap<CompoundTag> taskTags,
                                         Long2ObjectOpenHashMap<CompoundTag> rewardTags) {
        if (!Files.exists(chapterFile)) return;
        CompoundTag root = SNBT.read(chapterFile);
        if (root == null) return;
        ListTag quests = root.getList("quests", Tag.TAG_COMPOUND);
        for (int i = 0; i < quests.size(); i++) {
            CompoundTag q = quests.getCompound(i);
            gregsky$put(questTags, q);
            ListTag tasks = q.getList("tasks", Tag.TAG_COMPOUND);
            for (int j = 0; j < tasks.size(); j++) gregsky$put(taskTags, tasks.getCompound(j));
            ListTag rewards = q.getList("rewards", Tag.TAG_COMPOUND);
            for (int j = 0; j < rewards.size(); j++) gregsky$put(rewardTags, rewards.getCompound(j));
        }
    }

    private static void gregsky$put(Long2ObjectOpenHashMap<CompoundTag> map, CompoundTag tag) {
        try {
            map.put(Long.parseUnsignedLong(tag.getString("id"), 16), tag);
        } catch (NumberFormatException ignored) {
            // non-hex ids are not ours to repair
        }
    }
}
