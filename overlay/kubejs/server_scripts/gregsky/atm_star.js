// priority -100
// ATM10+GT: a harder ATM Star, mixing ATM10: To the Sky's (TeezTech's) Extended Crafting star with ATM10's Star Altar star.
// Main route: TTS's 9x9 Ultimate Table pattern. It keeps its 8 singularities and the Ultimate Singularity (which takes
// all 19 singularities), with ATM10's heavier parts: Unobtainium-Allthemodium alloy blocks instead of Allthemodium
// blocks, 3x compressed Nether Star blocks instead of Vibranium blocks, Unobtainium-Vibranium alloy blocks (2 of them
// Awakened) instead of Unobtainium blocks, plus the Patrick Star, creative essence and Dimensional Seed.
// ATM10's plain Star Altar route is removed (it skips the singularities); its shard route stays but also needs the
// Ultimate Singularity. Low priority so this runs after ATM10's star_altar.js.
ServerEvents.recipes(event => {
  event.remove({ output: 'allthetweaks:atm_star' })

  const sing = id => ({ type: 'neoforge:components', items: 'extendedcrafting:singularity',
                        components: { 'extendedcrafting:singularity_id': `extendedcrafting:${id}` } })
  const item = id => ({ item: id })

  event.custom({
    type: 'extendedcrafting:shaped_table',
    pattern: [
      '    A    ',
      '   BCB   ',
      ' BBDEDBB ',
      'WFGHIJKLW',
      ' BBMNOBB ',
      '  DBBBD  ',
      ' BQDDDRB ',
      'BSBPXZBTB',
      'AA     AA'
    ],
    key: {
      A: item('allthemodium:unobtainium_vibranium_alloy_block'),
      B: item('allthemodium:unobtainium_allthemodium_alloy_block'),
      C: sing('iron'),
      D: item('allthecompressed:nether_star_block_3x'),
      E: item('extendedcrafting:ultimate_singularity'),
      F: sing('gold'),
      G: item('allthetweaks:philosophers_fuel'),
      H: item('allthetweaks:withers_compass'),
      I: item('allthetweaks:pulsating_black_hole'),
      J: item('allthetweaks:oblivion_shard'),
      K: item('allthetweaks:nexium_emitter'),
      L: sing('lapis_lazuli'),
      M: item('allthetweaks:dragon_soul'),
      N: sing('glowstone'),
      O: item('allthetweaks:improbable_probability_device'),
      P: item('allthetweaks:patrick_star'),
      Q: sing('emerald'),
      R: sing('diamond'),
      S: sing('copper'),
      T: sing('redstone'),
      // Awakened Unobtainium-Vibranium Alloy Block (made in ATM10's Star Altar): the alloy block with Unbreaking I
      W: { type: 'neoforge:components', items: 'allthemodium:unobtainium_vibranium_alloy_block',
           components: { 'minecraft:enchantments': { levels: { 'minecraft:unbreaking': 1 } } }, strict: false },
      X: item('mysticalagradditions:creative_essence'),
      Z: item('allthetweaks:dimensional_seed')
    },
    result: { id: 'allthetweaks:atm_star' }
  }).id('kubejs:atm10gt/atm_star')

  // ATM10's shard route (Infused Patrick Star + 5 fragments), now also needing the Ultimate Singularity
  event.recipes.modern_industrialization.star_altar(2048, 200)
    .itemIn('actuallyadditions:lens_of_the_killer')
    .itemIn('kubejs:atm_star_shard_1')
    .itemIn('kubejs:atm_star_shard_2')
    .itemIn('kubejs:atm_star_shard_3')
    .itemIn('kubejs:atm_star_shard_4')
    .itemIn('kubejs:atm_star_shard_5')
    .itemIn('forbidden_arcanus:mundabitur_dust')
    .itemIn('forbidden_arcanus:corrupti_dust')
    .itemIn(`allthetweaks:patrick_star[enchantments={levels:{"minecraft:mending":1}},custom_name='{"extra":[{"italic":false,"text":"Infused Patrick Star"}],"text":""}']`)
    .itemIn('extendedcrafting:ultimate_singularity')
    .itemOut('allthetweaks:atm_star')
    .id('kubejs:atm10gt/atm_star_from_fragments')
})
