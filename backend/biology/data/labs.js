/**
 * Two laboratories share one engine and one content catalogue: "human" (Human Biology) and "micro" (Microbiology).
 * These rules decide where every published item belongs. "both" is shown in either lab, null in neither list.
 * Categories an owner adds later count as "both", so new content never disappears.
 */
const HUMAN = ["human-anatomy", "blood-cell-laboratory", "medical-operations", "physiology", "histology", "surgery", "examination", "red-blood-cells", "white-blood-cells", "platelets", "blood-components", "human-cells", "cells"];
const MICRO = ["microbiology", "bacteria", "viruses", "fungi", "parasites", "cocci", "bacilli", "curved-bacteria", "spiral-bacteria", "bacterial-forms", "protozoa", "helminths", "staining", "culture", "identification", "molecular", "diagnostics", "experiments"];
const ofCategory = (c) => (HUMAN.includes(c) ? "human" : MICRO.includes(c) ? "micro" : "both");

/** Items whose category alone would put them in the wrong lab. */
const EXPERIMENTS = { "observe-plant-cells": "micro", "differential-microscopy": "micro", "advanced-immunology": "human", "advanced-diagnosis": "human" };
const TOPICS = { "introduction-to-cells": "human" };

export const experimentLab = (e) => EXPERIMENTS[e.slug] ?? ofCategory(e.category);
export const topicLab = (t) => TOPICS[t.slug] ?? ofCategory(t.category);
export const organismLab = (o) => (o.slug === "plant-cell" ? null : ["cell", "blood-cell"].includes(o.organismType) ? "human" : "micro");
/** Organ and blood diseases are human. An infection of an organ (pneumonia, hepatitis) is in both: as organ change and as organism. */
export const diseaseLab = (d) => (["bacterial", "viral", "fungal", "parasitic"].includes(d.diseaseCategory) ? (d.organ ? "both" : "micro") : "human");
export const specimenLab = (s) => (["blood", "platelets", "animal", "tissue"].includes(s.specimenType) ? "human" : "micro");
const LAB_BENCH = ["microscope", "test-tube", "specimen-container", "centrifuge", "slide", "coverslip"];
export const instrumentLab = (i) => (LAB_BENCH.includes(i.id) ? "both" : i.group === "Laboratory" || i.id === "dropper" ? "micro" : "human");

const SHARED_VIEWS = ["home", "levels", "library", "infections", "microscope", "experiments", "instruments", "saved"];
const VIEWS = { human: [...SHARED_VIEWS, "body", "organs", "diseases", "blood", "operations"], micro: [...SHARED_VIEWS, "staining"] };
export const viewInLab = (view, lab) => VIEWS[lab].includes(view);
export const inLab = (owner, lab) => owner === "both" || owner === lab;

/** The introduction to the microscope is in both labs, with slides that suit each one. */
const INTRO = { human: ["tissue-cheek", "smear-normal", "tissue-skin"], micro: ["tissue-onion", "slide-escherichia-coli", "slide-candida-albicans"] };
export const microscopeSlides = (slugs, lab) => (slugs.includes("tissue-onion") && slugs.includes("smear-normal") ? INTRO[lab] : slugs);
