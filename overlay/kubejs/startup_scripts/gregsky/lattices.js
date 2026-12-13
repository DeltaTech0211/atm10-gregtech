// ATM10 + GregTech: tier lattices. TeezTech gated its late GT content behind Allthemodium, Vibranium and Unobtainium
// sieve meshes. Regular ATM10 has no sieving, so the meshes become plain catalyst items ("lattices") made in GT
// assemblers (server_scripts/gregsky/lattices.js). They keep TeezTech's item IDs, so the geode and bee recipes that
// use a mesh as an unconsumed catalyst work unchanged. Names are in assets/kubejs/lang/en_us.json.
StartupEvents.registry("item", (allthemods) => {
  ;["allthemodium_mesh", "vibranium_mesh", "unobtainium_mesh"].forEach((id) => {
    allthemods.create(id).maxStackSize(16)
  })
})
