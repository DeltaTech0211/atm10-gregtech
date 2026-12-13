// ATM10 + GregTech: lattice recipes and Mekanism processing for GT ores.
// Lattices (startup_scripts/gregsky/lattices.js) are the tier catalysts for the GT geodes and the gated bees.
// Each is made in a GT assembler from the previous lattice, ATM metal plates, GT rods and that tier's circuits:
//   Allthemodium Lattice  LV   (geodes for pyrolusite, tantalite, chalcopyrite, pentlandite)
//   Vibranium Lattice     HV   (bauxite, beryllium, molybdenite, sphalerite, bastnasite, stibnite)
//   Unobtainium Lattice   EV   (ilmenite, chromite, scheelite, tungstate, cooperite, naquadah, pitchblende)
// The ore lists below come from TeezTech's mesh tiers; here they only drive the Mekanism recipes.

const GREGSKY_TIERS = [
  {
    mesh: "kubejs:allthemodium_mesh",
    ores: [
      "almandine", "amethyst", "apatite", "asbestos", "basaltic_mineral_sand", "bentonite", "calcite",
      "cassiterite", "cassiterite_sand", "chalcopyrite", "cinnabar", "coal", "cobaltite", "copper", "diamond",
      "diatomite", "fullers_earth", "galena", "garnet_sand", "garnierite", "glauconite_sand", "goethite", "gold",
      "granitic_mineral_sand", "graphite", "green_sapphire", "grossular", "gypsum", "hematite", "iron", "kyanite",
      "lapis", "lazurite", "lead", "lepidolite", "magnesite", "magnetite", "malachite", "mica", "nickel", "oilsands",
      "olivine", "opal", "pentlandite", "pollucite", "pyrite", "pyrochlore", "pyrolusite", "pyrope", "realgar",
      "red_garnet", "redstone", "rock_salt", "ruby", "salt", "sapphire", "silver", "soapstone", "sodalite",
      "spessartine", "spodumene", "talc", "tantalite", "tin", "tricalcium_phosphate", "vanadium_magnetite",
      "yellow_garnet", "yellow_limonite", "zeolite", "trona", "fluorite", "dolomite"
    ]
  },
  {
    mesh: "kubejs:vibranium_mesh",
    ores: [
      "alunite", "barite", "bastnasite", "bauxite", "beryllium", "blue_topaz", "bornite", "certus_quartz", "chalcocite",
      "electrotine", "emerald", "molybdenite", "molybdenum", "monazite", "neodymium", "nether_quartz", "powellite",
      "quartzite", "saltpeter", "sphalerite", "stibnite", "sulfur", "tetrahedrite", "thorium", "topaz", "wulfenite"
    ]
  },
  {
    mesh: "kubejs:unobtainium_mesh",
    ores: [
      "aluminium", "chromite", "cooperite", "ilmenite", "lithium", "naquadah", "palladium", "pitchblende",
      "plutonium_239", "scheelite", "tungstate", "uraninite", "trinium"
    ]
  }
]

// Metals Mekanism already processes through c:raw_materials tags; GT's raw ores carry those tags.
const MEKANISM_NATIVE = ["iron", "gold", "copper", "tin", "lead", "osmium", "uranium"]

ServerEvents.recipes((allthemods) => {
  const gtItem = (prefix, name) => {
    // GT 8: materials are looked up from their id string (GTMaterials.get is gone); unknown ids throw
    let stack
    try {
      stack = ChemicalHelper.get(prefix, `gtceu:${name}`, 1)
    } catch (e) {
      return null
    }
    return stack == null || stack.isEmpty() ? null : stack
  }

  // ===== Lattices =====
  const lattice = (id, previous, metal, rod, circuit, eut) => {
    const inputs = [`4x allthemodium:${metal}_plate`, `4x #c:rods/${rod}`, `2x #gtceu:circuits/${circuit}`]
    if (previous) inputs.unshift(previous)
    allthemods.recipes.gtceu
      .assembler(`gregsky:lattice/${id}`)
      .itemInputs(inputs)
      .inputFluids(Fluid.of("gtceu:soldering_alloy", 288))
      .itemOutputs(`kubejs:${id}`)
      .duration(400)
      .EUt(eut)
  }
  lattice("allthemodium_mesh", null, "allthemodium", "steel", "lv", 30)
  lattice("vibranium_mesh", "kubejs:allthemodium_mesh", "vibranium", "stainless_steel", "hv", 480)
  lattice("unobtainium_mesh", "kubejs:vibranium_mesh", "unobtainium", "titanium", "ev", 1920)

  // ===== Mekanism compatibility for GT ores =====
  // Enrichment Chamber: 3 raw -> 4 dust (Mekanism's own rate). Crusher: raw -> GT crushed ore.
  GREGSKY_TIERS.forEach((tier) => {
    tier.ores.forEach((ore) => {
      if (MEKANISM_NATIVE.includes(ore)) return
      const dust = gtItem(TagPrefix.dust, ore)
      const crushed = gtItem(TagPrefix.crushed, ore)
      if (dust == null || gtItem(TagPrefix.rawOre, ore) == null) return
      allthemods
        .custom({
          type: "mekanism:enriching",
          input: { count: 3, tag: `c:raw_materials/${ore}` },
          output: { count: 4, id: dust.id }
        })
        .id(`gregsky:mekanism/enriching/${ore}_dust_from_raw`)
      if (crushed != null) {
        allthemods
          .custom({
            type: "mekanism:crushing",
            input: { count: 1, tag: `c:raw_materials/${ore}` },
            output: { count: 1, id: crushed.id }
          })
          .id(`gregsky:mekanism/crushing/${ore}_crushed_from_raw`)
        allthemods
          .custom({
            type: "mekanism:enriching",
            input: { count: 1, item: crushed.id },
            output: { count: 1, id: dust.id }
          })
          .id(`gregsky:mekanism/enriching/${ore}_dust_from_crushed`)
      }
    })
  })
})
