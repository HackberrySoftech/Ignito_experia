/** Texts for every selectable part of the procedural models: part id → [name, description, function, internal?]. */
const I = true;
const BACTERIUM = {
  capsule: ["Capsule", "A loose outer coat, usually of sugars.", "Protects the cell from phagocytes and drying."],
  "outer-membrane": ["Outer membrane", "A second membrane outside the thin wall, carrying lipopolysaccharide.", "Blocks many antibiotics and detergents. Its lipid A is an endotoxin."],
  "mycolic-layer": ["Mycolic acid layer", "A thick waxy layer of long fatty acids linked to the wall.", "Makes the cell acid-fast and resistant to drying and many drugs."],
  "surface-layer": ["Surface (S) layer", "A crystal-like sheet of protein around the wall.", "Helps the cell stick to the gut lining and avoid defences."],
  "cell-wall": ["Cell wall (peptidoglycan)", "A mesh of sugar chains joined by short peptides.", "Gives the cell its shape and stops it bursting."],
  "cell-membrane": ["Cell membrane", "A double layer of phospholipids with proteins.", "Controls transport and makes ATP."],
  cytoplasm: ["Cytoplasm", "Water-based gel crowded with enzymes.", "Most of the cell's chemical reactions happen here.", I],
  nucleoid: ["Nucleoid", "The folded chromosome, with no membrane around it.", "Carries the genes of the cell.", I],
  ribosomes: ["Ribosomes (70S)", "Thousands of small particles of RNA and protein.", "Make proteins. Many antibiotics target them.", I],
  plasmids: ["Plasmids", "Small DNA rings separate from the chromosome.", "Often carry genes for resistance or toxins and can pass to other cells.", I],
  flagella: ["Flagella", "Long helical protein filaments turned by a motor in the membrane.", "Rotate to push the cell towards food or away from harm."],
  "axial-filament": ["Axial filaments", "Flagella that lie between the inner and outer membranes.", "Turn the whole cell like a corkscrew through thick fluid.", I],
  pili: ["Pili (fimbriae)", "Thin straight protein hairs.", "Attach the cell to surfaces. Special pili pass DNA to other cells."],
  fimbriae: ["Surface fibrils (M protein)", "A fuzzy coat of protein fibres on the wall.", "Attaches the cell to tissue and blocks phagocytosis."],
  endospore: ["Endospore", "A dehydrated core wrapped in several tough coats.", "Survives heat, drying and disinfectants for years, then grows again.", I],
  granules: ["Storage granules", "Dark grains of stored phosphate or lipid.", "Store phosphate and energy. They stain a different colour from the cell.", I],
  injectisome: ["Secretion needles", "Needle-like protein tubes that cross both membranes.", "Inject bacterial proteins into host cells."],
  "actin-tail": ["Actin tail", "A comet-like tail of the host cell's own actin.", "Pushes the bacterium through the host cell and into the next one."],
  "spore-chain": ["Spore chains", "Rows of spores at the tips of aerial filaments.", "Spread the organism through air and soil."],
};
const VIRUS = {
  envelope: ["Envelope", "A lipid membrane taken from the host cell.", "Fuses with the next host cell. Soap and alcohol destroy it."],
  matrix: ["Matrix protein", "A protein layer under the envelope.", "Gives shape and joins the envelope to the core.", I],
  tegument: ["Tegument", "A protein-filled space between capsid and envelope.", "Carries proteins that take over the host cell at once.", I],
  capsid: ["Capsid", "A protein shell built from repeated units.", "Protects the genome and delivers it to the host cell."],
  "inner-capsid": ["Inner capsid layers", "Two further protein shells inside the outer one.", "Keep double-stranded RNA hidden and copy it inside the particle.", I],
  pentons: ["Penton bases", "Five-part units at the 12 corners of the capsid.", "Anchor the fibres and help the virus leave the endosome."],
  fibres: ["Attachment fibres", "Protein spikes that stand out from the capsid.", "Recognise and bind the host cell receptor."],
  genome: ["Genome", "The genetic material of the virus.", "Holds the instructions for making new virus particles.", I],
  enzymes: ["Viral enzymes", "Reverse transcriptase, integrase and protease.", "Copy RNA into DNA, insert it into the host genome and cut new proteins.", I],
  haemagglutinin: ["Haemagglutinin (H)", "Three-part spike and the commonest surface protein.", "Binds sialic acid and starts membrane fusion."],
  neuraminidase: ["Neuraminidase (N)", "Mushroom-shaped enzyme with four heads.", "Cuts sialic acid so new virus can leave. Oseltamivir blocks it."],
  "spike-protein": ["Spike protein (S)", "Large club-shaped three-part spike.", "Binds ACE2 and fuses the membranes. It is the main vaccine target."],
  "membrane-protein": ["Membrane protein (M)", "The most common protein in the envelope.", "Shapes the particle and gathers its parts."],
  "envelope-protein": ["Envelope protein (E)", "Small five-part pore.", "Helps particles form and leave the cell."],
  "gp120-gp41": ["Envelope spike (gp120–gp41)", "Three gp120 heads on gp41 stems.", "gp120 binds CD4 and a co-receptor. gp41 fuses the membranes."],
  "surface-antigen": ["Surface antigen (HBsAg)", "Protein packed tightly in the envelope.", "Attaches to liver cells. Used in tests and in the vaccine."],
  "e1-e2-glycoprotein": ["E1–E2 glycoproteins", "Paired proteins in the envelope.", "Bind liver cell receptors. They change quickly to escape antibodies."],
  "e-protein": ["Envelope protein (E)", "Ninety flat pairs that cover the surface.", "Binds the cell and fuses in the acid endosome."],
  glycoproteins: ["Surface glycoproteins", "About twelve kinds of short spike.", "Attach the virus and fuse it with the cell."],
  "g-protein": ["Glycoprotein (G)", "Three-part spikes over the surface.", "Bind receptors on nerve and muscle cells."],
  collar: ["Collar", "Ring between head and tail.", "Joins head and tail and helps hold the fibres."],
  "tail-sheath": ["Tail sheath", "Rings of protein around a hollow tube.", "Contracts and drives the tube through the bacterial wall."],
  baseplate: ["Baseplate", "Six-sided plate at the end of the tail.", "Starts sheath contraction once the phage is attached."],
  "tail-fibres": ["Long tail fibres", "Six thin jointed legs.", "Recognise receptors on the bacterium."],
};
const CORE = { "cell-wall": ["Fungal cell wall", "A rigid layer of chitin, glucans and mannoproteins.", "Gives shape and strength. Echinocandin drugs block glucan."], nucleus: ["Nucleus", "Membrane-bound store of DNA.", "Controls the cell. Its presence makes fungi eukaryotes.", I], vacuole: ["Vacuole", "Large fluid-filled sac.", "Stores nutrients and controls pressure.", I] };
const HYPHA = { hyphae: ["Hyphae", "Thread-like tubes that grow at the tip.", "Grow through food and absorb nutrients. Together they form the mycelium."], septa: ["Septa", "Cross walls with a central pore.", "Divide the hypha but let cytoplasm pass.", I], nucleus: CORE.nucleus };
const CONIDIA = { conidia: ["Conidia", "Dry spores made at the tips of phialides.", "Spread the fungus through the air."], phialides: ["Phialides", "Flask-shaped cells.", "Produce chains of conidia, one after another."], conidiophore: ["Conidiophore", "Upright stalk that rises from the hyphae.", "Lifts the spores into the air."] };
const SPOR = { sporangium: ["Sporangium", "Round sac full of spores.", "Bursts to release thousands of sporangiospores."], spores: ["Sporangiospores", "Spores formed inside the sac.", "Grow into new mycelium.", I], columella: ["Columella", "Dome at the top of the stalk inside the sac.", "Supports the sporangium.", I], sporangiophore: ["Sporangiophore", "Upright stalk.", "Holds the sporangium above the food."] };
const FUNGUS = {
  candida: { "yeast-cell": ["Yeast cell (blastoconidium)", "Oval single cell.", "Grows and divides by budding."], ...CORE, bud: ["Bud", "Daughter cell growing from the mother cell.", "Separates to become a new yeast cell."], "bud-scar": ["Bud scars", "Chitin rings left by earlier buds.", "Show how often a cell has divided."], pseudohyphae: ["Pseudohyphae", "Chains of long buds, pinched where they join.", "Help the yeast spread into tissue."] },
  cryptococcus: { capsule: ["Polysaccharide capsule", "Very thick sugar coat.", "Stops phagocytosis and is the target of the antigen test."], ...CORE, bud: ["Narrow-based bud", "Single bud on a thin neck.", "Forms a new cell."] },
  aspergillus: { conidia: CONIDIA.conidia, phialides: CONIDIA.phialides, metulae: ["Metulae", "Extra row of cells under the phialides.", "Carry several phialides each."], vesicle: ["Vesicle", "Swollen top of the stalk.", "Carries the spore-forming cells."], conidiophore: CONIDIA.conidiophore, "foot-cell": ["Foot cell", "T-shaped base of the stalk.", "Anchors the conidiophore in the mycelium."], ...HYPHA },
  penicillium: { conidia: CONIDIA.conidia, phialides: CONIDIA.phialides, metulae: ["Metulae and branches", "Finger-like branches below the phialides.", "Form the brush (penicillus)."], conidiophore: CONIDIA.conidiophore, ...HYPHA },
  rhizopus: { ...SPOR, stolon: ["Stolon", "Runner that arches over the surface.", "Spreads the colony to a new spot."], rhizoids: ["Rhizoids", "Root-like branches under the stalks.", "Anchor the fungus and absorb food."], hyphae: HYPHA.hyphae },
  mucor: { ...SPOR, hyphae: ["Broad hyphae", "Wide tubes with few or no cross walls.", "Absorb food. The missing septa are typical of this group."] },
  dermatophyte: { macroconidia: ["Macroconidia", "Large spindle-shaped spores with several cells.", "Identify the genus."], microconidia: ["Microconidia", "Small single-celled spores along the hyphae.", "Spread the infection."], ...HYPHA },
};
const NUC = (d = "Membrane-bound nucleus.") => ["Nucleus", d, "Holds the DNA of the cell.", I];
const PARASITE = {
  "plasmodium-falciparum": { "red-cell": ["Host red blood cell", "The infected cell. It keeps its normal size.", "Gives the parasite haemoglobin as food."], ring: ["Ring trophozoite", "Thin ring of cytoplasm round a food vacuole.", "Early feeding stage.", I], chromatin: ["Chromatin dot", "Dark red nucleus of the parasite. Two dots are common.", "Holds the DNA of the parasite.", I], gametocyte: ["Gametocyte", "Banana-shaped sexual stage.", "Infects the mosquito."], hemozoin: ["Haemozoin pigment", "Dark crystals left from digested haemoglobin.", "Makes toxic haem harmless.", I] },
  "entamoeba-histolytica": { ectoplasm: ["Ectoplasm and pseudopodia", "Clear outer layer that flows forward.", "Moves the cell and surrounds food."], endoplasm: ["Endoplasm", "Granular inner cytoplasm.", "Holds food vacuoles.", I], nucleus: NUC("Ring of fine chromatin with a small central karyosome."), "red-cells": ["Swallowed red cells", "Red blood cells inside food vacuoles.", "Food. They show that the species invades tissue.", I] },
  "giardia-lamblia": { body: ["Cell body", "Pear-shaped and curved like a spoon.", "Fits against the gut wall."], disc: ["Ventral sucking disc", "Rigid cup of microtubules.", "Holds the cell to the gut lining."], nuclei: ["Two nuclei", "Equal nuclei, both active.", "Give the typical face-like look.", I], flagella: ["Flagella", "Four pairs.", "Swim and help the disc attach."], "median-body": ["Median body", "Bar of microtubules that looks like a mouth.", "Stores parts of the disc.", I] },
  trypanosoma: { body: ["Cell body", "Slender, tapered body.", "Covered by a dense surface coat that keeps changing."], membrane: ["Undulating membrane", "Fold lifted by the flagellum.", "Drives the cell through blood."], flagellum: ["Flagellum", "Runs along the body and leaves at the front.", "Movement and sensing."], nucleus: NUC(), kinetoplast: ["Kinetoplast", "Dense DNA of the single mitochondrion.", "Codes for mitochondrial proteins.", I] },
  leishmania: { body: ["Promastigote body", "Slim spindle.", "Living form in the sandfly."], flagellum: ["Flagellum", "One flagellum at the front.", "Pulls the cell forward."], nucleus: NUC(), kinetoplast: ["Kinetoplast", "Rod-shaped DNA in front of the nucleus.", "Used to recognise the parasite.", I], amastigote: ["Amastigotes", "Small oval forms without a free flagellum.", "Living form inside human macrophages."] },
  "toxoplasma-gondii": { body: ["Pellicle", "Three-layered outer coat.", "Keeps the crescent shape."], conoid: ["Conoid (apical complex)", "Spiral cone at the pointed end.", "Pushes into the host cell."], rhoptries: ["Rhoptries", "Club-shaped sacs at the front.", "Release proteins used in invasion.", I], nucleus: NUC(), apicoplast: ["Apicoplast", "Small remnant of an algal chloroplast.", "Makes fatty acids. It is a drug target.", I] },
  "trichomonas-vaginalis": { body: ["Cell body", "Pear-shaped and flexible.", "Changes shape as it sticks to cells."], flagella: ["Front flagella", "A tuft of four.", "Give a jerky swimming movement."], membrane: ["Undulating membrane", "Runs along half the body.", "Helps movement."], axostyle: ["Axostyle", "Stiff rod of microtubules.", "Supports the cell and sticks out behind.", I], nucleus: NUC(), hydrogenosomes: ["Hydrogenosomes", "Granules that replace mitochondria.", "Make ATP and hydrogen without oxygen.", I] },
  "balantidium-coli": { body: ["Cell body", "Large oval cell.", "Biggest protozoan found in humans."], cilia: ["Cilia", "Rows of short hairs over the whole surface.", "Swim and sweep in food."], cytostome: ["Cytostome", "Funnel-shaped cell mouth.", "Takes in bacteria and starch."], macronucleus: ["Macronucleus", "Large, kidney-shaped.", "Runs daily cell activity.", I], micronucleus: ["Micronucleus", "Small and round, in the notch of the large nucleus.", "Used in sexual exchange.", I], vacuoles: ["Contractile vacuoles", "Clear sacs that fill and empty.", "Pump out water.", I] },
  "ascaris-lumbricoides": { cuticle: ["Cuticle", "Tough smooth outer coat.", "Resists digestive enzymes."], lips: ["Three lips", "One upper and two lower lips.", "Hold on and feed."], intestine: ["Intestine", "Straight flat tube.", "Absorbs digested food.", I], ovaries: ["Uterus and ovaries", "Long coiled tubes.", "Produce about 200,000 eggs a day.", I], egg: ["Fertile egg", "Round egg with a bumpy brown coat.", "Survives in soil for years."] },
  taenia: { suckers: ["Suckers", "Four round muscular cups.", "Hold the worm to the gut wall."], hooks: ["Rostellum with hooks", "Crown of two rows of hooks, in T. solium.", "Extra anchor in the gut wall."], scolex: ["Scolex", "Head, 1 to 2 mm wide.", "Attachment organ. It has no mouth."], neck: ["Neck", "Narrow zone behind the head.", "Forms new segments."], proglottids: ["Proglottids", "Flat segments. The oldest are at the end.", "Each has male and female organs."], uterus: ["Branched uterus", "Tree-like tube full of eggs.", "The number of branches separates the species.", I] },
  "enterobius-vermicularis": { cuticle: ["Cuticle", "Smooth white coat.", "Protects the worm."], alae: ["Cervical alae", "Wing-like swellings at the head.", "Useful for identification."], bulb: ["Oesophageal bulb", "Round muscular bulb.", "Pumps food into the gut.", I], uterus: ["Uterus with eggs", "Fills most of the body.", "Holds about 10,000 eggs.", I], tail: ["Pointed tail", "Long, thin and sharp in the female.", "Gives the name pinworm."], egg: ["Egg", "Flat on one side with a larva inside.", "Can infect within hours."] },
  hookworm: { cuticle: ["Cuticle", "Finely ringed coat.", "Protects the worm."], "buccal-capsule": ["Buccal capsule", "Deep mouth cup.", "Draws in a plug of gut lining."], teeth: ["Teeth", "Two pairs of sharp teeth.", "Cut small blood vessels."], intestine: ["Blood-filled intestine", "Dark tube.", "Digests the blood.", I], bursa: ["Copulatory bursa", "Fan-shaped end of the male.", "Holds the female in mating."] },
  schistosoma: { male: ["Male worm", "Broad body folded into a groove.", "Holds and feeds the female."], groove: ["Gynaecophoric canal", "Groove along the male.", "The female lives inside it."], female: ["Female worm", "Long, thin and round.", "Lays about 300 eggs a day."], suckers: ["Oral and ventral suckers", "Two cups near the front.", "Grip the wall of the vein."], egg: ["Egg with lateral spine", "Large oval egg.", "Works its way through tissue and causes most of the damage."] },
};
const MEM = ["Cell membrane", "Flexible phospholipid double layer.", "Separates the cell from the plasma and carries its receptors."];
const BLOOD = {
  rbc: { membrane: ["Red cell membrane", "Lipid layer on a net of spectrin.", "Lets the cell bend through capillaries and recover its shape."], hemoglobin: ["Haemoglobin", "Protein that fills about a third of the cell.", "Carries oxygen and some carbon dioxide.", I], pallor: ["Central pallor", "The thin middle of the disc looks pale.", "Its size shows how much haemoglobin the cell has."] },
  wbc: { membrane: MEM, cytoplasm: ["Cytoplasm", "Its colour and amount help identify the cell.", "Holds granules and organelles.", I], nucleus: ["Nucleus", "Its shape identifies the cell type.", "Controls the cell.", I], granules: ["Granules", "Sacs of enzymes and signal molecules.", "Released to kill microbes or signal inflammation.", I], vacuoles: ["Vacuoles", "Clear bubbles in the cytoplasm.", "Digest what the cell has taken in.", I] },
  platelet: { membrane: ["Platelet membrane", "Carries receptors for collagen and fibrinogen.", "Sticks to damaged vessels and other platelets."], alpha: ["Alpha granules", "The commonest granules.", "Release fibrinogen and growth factors.", I], dense: ["Dense granules", "Small dark granules.", "Release ADP, calcium and serotonin.", I], microtubules: ["Microtubule ring", "Coil under the membrane.", "Keeps the resting disc shape.", I], pseudopods: ["Filopodia", "Thin actin spikes.", "Reach out to other platelets and fibrin."], fibrin: ["Fibrin threads", "Net of protein fibres.", "Holds the plug together."], "red-cells": ["Trapped red cells", "Red cells caught in the net.", "Give a clot its colour."] },
  megakaryocyte: { membrane: MEM, nucleus: ["Many-lobed nucleus", "One nucleus with up to 64 sets of chromosomes.", "Supports the large size of the cell.", I], granules: ["Granules", "Future platelet granules.", "Are shared out among the platelets.", I], proplatelets: ["Proplatelets", "Long arms with beads.", "Reach into a sinusoid and break up."], platelets: ["New platelets", "Fragments released from the tips.", "Enter the blood."] },
  "plasma-tube": { tube: ["Tube", "Blood after spinning in a centrifuge.", "Lets the layers be measured."], plasma: ["Plasma", "Yellow fluid of water, proteins, salts and hormones.", "Carries cells, nutrients and waste."], "buffy-coat": ["Buffy coat", "Thin pale layer under 1 % of the volume.", "Holds the white cells and platelets."], "red-cells": ["Packed red cells", "About 45 % of the volume.", "Their share is the haematocrit."] },
  hemoglobin: { alpha: ["Alpha chains", "Two chains of 141 amino acids.", "Each holds one haem group."], beta: ["Beta chains", "Two chains of 146 amino acids.", "Changed in sickle cell disease."], heme: ["Haem groups", "Flat ring with one iron atom.", "The iron binds oxygen.", I], oxygen: ["Oxygen molecules", "One on each iron atom.", "Released in tissues that need it.", I] },
  marrow: { trabeculae: ["Bony trabeculae", "Thin struts of spongy bone.", "Support the marrow."], fat: ["Fat cells", "Large clear cells.", "Store energy and support blood formation."], sinusoid: ["Sinusoid", "Wide vessel with gaps in its wall.", "New cells enter the blood here."], islands: ["Red cell precursors", "Small dark cells in groups.", "Lose their nucleus to become red cells."], myeloid: ["Myeloid cells", "Developing granulocytes.", "Become neutrophils, eosinophils and basophils."], megakaryocyte: ["Megakaryocyte", "Giant cell beside a sinusoid.", "Releases platelets."] },
  hematopoiesis: { stem: ["Haematopoietic stem cell", "Rare self-renewing cell.", "Source of every blood cell."], myeloid: ["Common myeloid progenitor", "First step of the myeloid line.", "Gives red cells, platelets, granulocytes and monocytes."], lymphoid: ["Common lymphoid progenitor", "First step of the lymphoid line.", "Gives B, T and NK cells."], erythrocyte: ["Red blood cells", "End of the erythroid line.", "Driven by erythropoietin."], platelets: ["Megakaryocyte and platelets", "End of the platelet line.", "Driven by thrombopoietin."], granulocytes: ["Granulocytes", "Neutrophil, eosinophil and basophil.", "Innate defence."], monocyte: ["Monocyte", "Becomes a macrophage in tissue.", "Eats microbes and presents antigen."], lymphocytes: ["Lymphocytes", "B cells and T cells.", "Adaptive immunity."] },
};
const CELL = {
  animal: { membrane: MEM, cytoplasm: ["Cytoplasm", "Gel with the cytoskeleton.", "Holds the organelles.", I], nucleus: NUC("Large round nucleus with pores."), nucleolus: ["Nucleolus", "Dense body in the nucleus.", "Makes ribosomes.", I], mitochondria: ["Mitochondria", "Bean-shaped with folded inner membrane.", "Make ATP by respiration.", I], er: ["Endoplasmic reticulum", "Folded sheets joined to the nucleus.", "Makes proteins and lipids.", I], golgi: ["Golgi apparatus", "Stack of flat sacs.", "Sorts and packs proteins.", I], lysosomes: ["Lysosomes", "Small acidic sacs.", "Digest waste.", I], ribosomes: ["Ribosomes (80S)", "Free or on the ER.", "Make proteins.", I] },
  plant: { "cell-wall": ["Cell wall", "Stiff layer of cellulose.", "Gives shape and strength."], membrane: MEM, vacuole: ["Central vacuole", "Fills most of the cell.", "Stores water and keeps the cell firm.", I], chloroplasts: ["Chloroplasts", "Green organelles with stacked membranes.", "Make sugar from light.", I], nucleus: NUC("Pushed to the side by the vacuole."), mitochondria: ["Mitochondria", "Bean-shaped organelles.", "Make ATP by respiration.", I], golgi: ["Golgi apparatus", "Stack of flat sacs.", "Packs material for the wall.", I] },
  squamous: { membrane: MEM, cytoplasm: ["Cytoplasm", "Thin and clear.", "Contains keratin fibres.", I], nucleus: NUC("Small, dark and central."), bacteria: ["Mouth bacteria", "Small cells on the surface.", "Normal flora of the mouth."] },
  muscle: { sarcolemma: ["Sarcolemma", "Membrane of the muscle fibre.", "Carries the electrical signal."], myofibrils: ["Myofibrils", "Bundles of actin and myosin.", "Shorten to produce force.", I], bands: ["Cross-striations", "Dark A bands and light I bands.", "Show the repeating sarcomeres.", I], nuclei: ["Edge nuclei", "Many nuclei under the membrane.", "Control a long stretch of fibre."], mitochondria: ["Mitochondria", "Between the myofibrils.", "Supply ATP.", I] },
  neuron: { dendrites: ["Dendrites", "Branched arms.", "Receive signals."], soma: ["Cell body", "Contains the nucleus.", "Adds up incoming signals."], axon: ["Axon", "Long single fibre.", "Carries the impulse."], myelin: ["Myelin sheath", "Fatty wrap from Schwann cells.", "Makes conduction faster."], terminals: ["Axon terminals", "End branches.", "Release neurotransmitter."] },
};

/** Which parts one bacterium has, from its model parameters. */
function bacteriumParts(m) {
  const has = [];
  if (m.capsule) has.push("capsule");
  if (m.wall === "neg" || m.wall === "spiro") has.push("outer-membrane");
  if (m.wall === "myco") has.push("mycolic-layer");
  if (m.slayer) has.push("surface-layer");
  has.push("cell-wall", "cell-membrane", "cytoplasm", "nucleoid", "ribosomes");
  if (m.plasmids) has.push("plasmids");
  if (m.flagella === "axial") has.push("axial-filament"); else if (m.flagella && m.flagella !== "none") has.push("flagella");
  for (const [k, id] of [["pili", "pili"], ["fimbriae", "fimbriae"], ["spore", "endospore"], ["granules", "granules"], ["injectisome", "injectisome"], ["actinTail", "actin-tail"], ["sporeChain", "spore-chain"]]) if (m[k]) has.push(id);
  return has;
}
function virusParts(m) {
  const has = [];
  if (m.envelope) has.push(...m.spikes.map((s) => s.id), "envelope");
  if (m.matrix) has.push("matrix");
  if (m.tegument) has.push("tegument");
  if (m.capsid) has.push("capsid");
  if (m.capsid === "triple") has.push("inner-capsid");
  if (m.pentonColor) has.push("pentons");
  if (m.fibres) has.push("fibres");
  if (m.capsid === "phage") has.push("collar", "tail-sheath", "baseplate", "tail-fibres");
  has.push("genome");
  if (m.enzymes) has.push("enzymes");
  return has;
}
/** Structure rows of one catalogue entry. `mesh` is the part id in the 3D model. */
export function structuresOf(o) {
  const m = o.model;
  let lib, ids;
  if (m.builder === "bacterium") { lib = BACTERIUM; ids = bacteriumParts(m); }
  else if (m.builder === "virus") { lib = VIRUS; ids = virusParts(m); }
  else {
    lib = { fungus: FUNGUS, parasite: PARASITE, blood: BLOOD, cell: CELL }[m.builder][m.kind];
    ids = Object.keys(lib);
    if (m.kind === "aspergillus" && m.series === 1) ids = ids.filter((i) => i !== "metulae");
    if (m.kind === "rbc" && ["sphere", "sickle"].includes(m.form)) ids = ids.filter((i) => i !== "pallor");
    if (m.kind === "wbc") ids = ids.filter((i) => (i !== "granules" || m.granules) && (i !== "vacuoles" || m.vacuoles));
    if (m.kind === "platelet") ids = ids.filter((i) => ({ rest: ["membrane", "alpha", "dense", "microtubules"], active: ["membrane", "pseudopods", "alpha", "dense"], aggregate: ["membrane", "pseudopods", "fibrin", "red-cells"] })[m.state].includes(i));
  }
  return ids.map((id) => {
    const [name, description, fn, internal] = lib[id];
    let text = description;
    if (id === "cell-wall" && m.builder === "bacterium") text = { pos: "Thick mesh of peptidoglycan, 20 to 80 nm. It keeps crystal violet, so the cell stains purple.", neg: "Thin mesh of peptidoglycan, 2 to 7 nm, between two membranes. It loses crystal violet, so the cell takes the pink counterstain.", myco: "Peptidoglycan joined to arabinogalactan and mycolic acids.", spiro: "Very thin and flexible peptidoglycan." }[m.wall] || description;
    if (id === "genome") text = `${o.characteristics[0]}.`;
    return { name, mesh: id, description: text, fn, internal: Boolean(internal) };
  });
}
