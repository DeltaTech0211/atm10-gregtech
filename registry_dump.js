// TEMPORARY (quest book audit): writes every registered item, block, fluid and entity id to
// kubejs/exported/registry_dump.json when a world loads. Delete this file after the audit.
ServerEvents.loaded((event) => {
  const BuiltInRegistries = Java.loadClass("net.minecraft.core.registries.BuiltInRegistries")
  const ids = (registry) => {
    const out = []
    registry.keySet().forEach((id) => out.push(String(id)))
    return out
  }
  JsonIO.write("kubejs/exported/registry_dump.json", {
    item: ids(BuiltInRegistries.ITEM),
    block: ids(BuiltInRegistries.BLOCK),
    fluid: ids(BuiltInRegistries.FLUID),
    entity_type: ids(BuiltInRegistries.ENTITY_TYPE)
  })
  console.info("[audit] registry dump written")
})
