/** Every Biology Lab activity whose state can be saved. Shared by the browser and the API (validation). */
export const EXPERIMENTS = [
  { id: "gastric-acidity", kind: "experiment", title: "Stomach Acidity & Neutralization", organ: "stomach", minutes: 20, summary: "Add ENO, antacid, milk or water to acidic gastric fluid and follow pH, CO₂ release and mucosal irritation live." },
  { id: "heart-function", kind: "experiment", title: "Human Heart Function", organ: "heart", minutes: 25, summary: "Run a beating heart through normal and abnormal rhythms while reading the ECG, pressures and cardiac output." },
  { id: "respiration", kind: "experiment", title: "Human Respiratory System", organ: "lungs", minutes: 25, summary: "Drive ventilation with the diaphragm, watch alveolar gas exchange and compare healthy and diseased lungs." },
  { id: "blood-circulation", kind: "experiment", title: "Blood Circulation", organ: "heart", minutes: 20, summary: "Follow oxygenated and deoxygenated blood round the body and see exercise redistribute organ blood flow." },
  { id: "kidney-filtration", kind: "experiment", title: "Kidney Filtration", organ: "kidneys", minutes: 25, summary: "Filter blood through a nephron, change blood pressure, ADH and glucose, and collect the urine that results." },
  { id: "cell-study", kind: "experiment", title: "Microscopic Cell Study", organ: "cell", minutes: 20, summary: "Explore organelles, compare animal and plant cells and step through mitosis." },
  { id: "nervous-system", kind: "experiment", title: "Human Nervous System", organ: "brain", minutes: 25, summary: "Inspect the brain's lobes, then fire a neuron and follow the action potential to the synapse." },
];
export const OPERATIONS = [
  { id: "appendectomy", kind: "operation", title: "Appendectomy", organ: "appendix", minutes: 20, summary: "Remove an inflamed appendix: prepare, incise, expose, clamp, divide and close." },
  { id: "brain-surgery", kind: "operation", title: "Brain Surgery: Craniotomy", organ: "brain", minutes: 25, summary: "Raise a bone flap, inspect and remove a lesion, then replace the flap." },
  { id: "coronary-stent", kind: "operation", title: "Coronary Stent Placement", organ: "heart", minutes: 20, summary: "Cross a coronary blockage, inflate a balloon, deploy a stent and restore flow." },
  { id: "blood-sample", kind: "operation", title: "Blood Sample Collection", organ: "arm", minutes: 10, summary: "Choose a vein, collect a venous sample and transfer it to a labelled tube." },
  { id: "wound-suturing", kind: "operation", title: "Wound Treatment & Suturing", organ: "skin", minutes: 15, summary: "Clean, close and dress a skin wound, then watch the stages of healing." },
  { id: "heart-examination", kind: "operation", examination: true, title: "Heart Inspection & Defibrillation", organ: "heart", minutes: 20, summary: "Read the ECG, listen to the valves, look into the chambers, check the coronary arteries and stop a simulated ventricular fibrillation." },
  { id: "gallbladder-examination", kind: "operation", examination: true, title: "Gallbladder Examination", organ: "gallbladder", minutes: 15, summary: "Find gallstones, see where they block bile and watch the organ recover once they are gone." },
  { id: "kidney-stone-removal", kind: "operation", examination: true, title: "Kidney Stone Procedure", organ: "kidneys", minutes: 15, summary: "Locate a stone in the ureter, pass an endoscope and remove it so urine can flow." },
  { id: "lung-examination", kind: "operation", examination: true, title: "Lung Inspection", organ: "lungs", minutes: 15, summary: "Listen to the lungs, look into the bronchi and take a sample from an inflamed lobe." },
  { id: "liver-examination", kind: "operation", examination: true, title: "Liver Pathology Examination", organ: "liver", minutes: 15, summary: "Inspect a fatty liver, take a biopsy and compare the tissue under the microscope." },
  { id: "skin-examination", kind: "operation", examination: true, title: "Skin Examination", organ: "skin", minutes: 10, summary: "Inspect a changed mole, take a small sample and close the wound." },
  { id: "vessel-examination", kind: "operation", examination: true, title: "Blood Vessel Inspection", organ: "artery", minutes: 15, summary: "Look inside a narrowed artery, compare the wall layers and restore the flow." },
];
/** Free laboratory tools. They can be saved like experiments, but they are not part of the experiment list. */
export const TOOLS = [
  { id: "microscope", kind: "tool", title: "Virtual Microscope", organ: "blood-cells", minutes: 0, summary: "Every slide of the laboratory under one working microscope." },
  { id: "staining-lab", kind: "tool", title: "Staining Laboratory", organ: "blood-cells", minutes: 0, summary: "Six staining methods on synthetic smears." },
];
export const MODULES = [...EXPERIMENTS, ...OPERATIONS, ...TOOLS];
export const findModule = (id) => MODULES.find((m) => m.id === id) || null;
