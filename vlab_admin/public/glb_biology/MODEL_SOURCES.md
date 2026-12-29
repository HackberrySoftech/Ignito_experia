# 3D model sources

Each `*.glb` in this folder is loaded by `app/lib/three/loaders.ts`. This file records
where each model came from, its license, and what was changed.

## liver.glb, gallbladder.glb, rectum.glb, stomach.glb, appendix.glb — BodyParts3D

**Attribution (required):**
BodyParts3D, © The Database Center for Life Science, licensed under
[CC Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
Modified for Anatomy Atelier as described below.

- Source: BodyParts3D release 4.0, PART-OF tree, polygon-reduction 99 %
  (`partof_BP3D_4.0_obj_99.zip`),
  <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html>
  (archive dated 2026-11-27, downloaded 2026-12-04).
- License page: <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html>.
  The README in the archive (updated 2025-02-25) states the database is licensed under
  CC BY 4.0. It permits redistribution and derivative works if attribution is given.
  Earlier releases used CC BY-SA 2.1 JP. The current CC BY 4.0 terms apply here.
- The source is a segmented, whole-body model of an adult male built by DBCLS. Only the
  element meshes listed below were extracted. No other body structure is in these files.

### Source element files used

| GLB | Node / mesh name | Source files (FMA concept) |
| --- | --- | --- |
| liver.glb | `Liver_RightLobe` | FJ2820 (segment IV), FJ2821 (V), FJ2822 (VI), FJ2409 (VII), FJ2823 + FJ2824 (VIII) |
| liver.glb | `Liver_LeftLobe` | FJ2818 (segment II), FJ2819 (III) |
| liver.glb | `Liver_CaudateLobe` | FJ2816 (caudate lobe, FMA13365) |
| liver.glb | `HepaticPortalVein` | FJ1853 (hepatic portal vein), FJ3122 / FJ3102 (right/left trunks), FJ1914, FJ3073, FJ3074, FJ3111, FJ3112, FJ3113, FJ3124–FJ3128 (intrahepatic branches) |
| gallbladder.glb | `Gallbladder` | FJ2817 (gallbladder, FMA7202) |
| gallbladder.glb | `CysticDuct` | FJ3080 (cystic duct, FMA14539) |
| rectum.glb | `Rectum` | FJ2571 (rectum, FMA14544) |
| rectum.glb | `ExternalAnalSphincter_Right` / `_Left` | FJ2548 / FJ2543 (external anal sphincter, FMA21930) |
| stomach.glb | `Stomach` | FJ2564 ("Stomach") |
| appendix.glb | `VermiformAppendix` | FJ2565 ("Appendix") |
| appendix.glb | `Mesoappendix` | FJ3397 ("Mesoappendix") |
| appendix.glb | `Caecum_AscendingColon_Cropped` | FJ2566 ("Ascending colon"), cropped, see below |
| appendix.glb | `DistalIleum` | FJ2598 ("Distal part of ileum") |

Each node's glTF `extras` also lists its TA term, source files and source concept names.

### Per-model record

| Field | stomach.glb | appendix.glb |
| --- | --- | --- |
| Structure | Stomach (Gaster), isolated | Vermiform appendix with mesoappendix, attached caecum (cropped) and terminal ileum |
| Original names | FJ2564 "Stomach" | FJ2565 "Appendix", FJ3397 "Mesoappendix", FJ2566 "Ascending colon", FJ2598 "Distal part of ileum" |
| Source URL | <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html> | same |
| Creator | The Database Center for Life Science (DBCLS), BodyParts3D | same |
| License | CC BY 4.0 | CC BY 4.0 |
| Attribution | as above | as above |
| Modifications | axes, light Taubin smoothing (4 passes), material, packaging | axes, smoothing (3 passes; 2 for the mesoappendix), colon cropped, materials, packaging |
| Export format | glTF 2.0 binary (`.glb`), quantised + meshopt, 14.8 KB, 907 vertices | glTF 2.0 binary (`.glb`), quantised + meshopt, 30.1 KB, 1,678 vertices |

**Stomach notes.** The BodyParts3D stomach is one closed surface. It already has short
stubs at the cardiac orifice and at the pylorus, where the source cut it from the
oesophagus and duodenum. No oesophagus or duodenum mesh was added. The cardia, fundus,
body, curvatures, pyloric antrum and pylorus are not separate meshes in the source, so
they are marked with hotspots on the single surface, not split into parts.

**Appendix notes.** BodyParts3D has no separate caecum mesh: its "Ascending colon"
(FJ2566) runs from the caecal pouch (source z ≈ 868 mm) up to the hepatic flexure
(z ≈ 1054 mm). To keep the specimen focused on the appendix, that mesh was **cut with a
horizontal plane at source z = 932 mm**, about 50 mm above the ileocaecal junction
(z ≈ 882 mm), and the cut was capped flat. That flat top is a display crop, not an
anatomical boundary. The "Caecum" hotspot marks the part of that mesh below the ileocaecal
junction. In the source, the appendix sits 0.65 mm from the colon surface and the
mesoappendix touches both. The distal ileum mesh ends about 3 mm from the colon at the
junction. These gaps were kept as they are. Haustra visible on the colon come from the
source surface. No appendiceal orifice is modelled, because the source meshes are closed
outer surfaces with no lumen.

### Modifications

1. **Axes:** BodyParts3D (+X patient-left, −Y anterior, +Z superior, mm) was rotated to
   glTF (+Y up, +Z toward the viewer, metres). The anterior view faces the camera, with
   the patient's right on screen-left. This is a proper rotation, so winding is unchanged.
2. **Lobe grouping (liver):** BodyParts3D gives the parenchyma as Couinaud segments, so
   they were grouped into gross-anatomy lobes along the falciform-ligament plane:
   left lobe = II + III, right lobe = IV–VIII, caudate lobe = I.
3. **Liver re-surfacing:** The separate segment meshes left hairline cracks between them.
   The parenchyma was rebuilt as one surface:
   - voxelised at 0.7 mm, cracks closed by 2 voxels, then iso-surface extraction (surface nets);
   - each vertex snapped back to the nearest original BodyParts3D surface;
   - Taubin smoothing, then simplification to about 70 k triangles;
   - the surface split back into the three lobe meshes by source segment.

   The outer shape follows the source surface. The inside is solid parenchyma.
4. **Smoothing:** All other meshes got light Taubin (non-shrinking) smoothing to remove
   faceting from the source's 99 % polygon reduction. Topology is unchanged.
5. **Materials:** Flat, untextured PBR materials (metalness 0) with restrained colours
   per structure. Labels, cameras, lights and animations are not included.
6. **Packaging:** Centred on the bounding box, quantised (`KHR_mesh_quantization`) and
   compressed (`EXT_meshopt_compression`) with glTF-Transform. All five files pass the
   Khronos glTF-Validator with 0 errors and 0 warnings.
7. **Plane crop (appendix.glb only):** As described in the appendix notes above.

These models come from a single reference body. They show normal adult anatomy for
teaching only. No clinician has validated them.

## salivary-glands.glb — Z-Anatomy glands with a translucent face for context

**Attribution (required):**
Salivary glands and facial skeleton: Z-Anatomy
(<https://github.com/Z-Anatomy/Models-of-human-anatomy>), licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), partly derived from
BodyParts3D. Skin of the head: BodyParts3D, © The Database Center for Life Science,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for Anatomy Atelier.
Because of the ShareAlike term, **this file is distributed under CC BY-SA 4.0.**

| Node | Source | Notes |
| --- | --- | --- |
| `ParotidGland_Left` / `_Right` | Z-Anatomy `Parotid gland.l` / `.r` | Open sheets. A reversed copy of each triangle was added so they render from both sides. |
| `SubmandibularGland_Left` / `_Right` | Z-Anatomy `Submandibular gland.l` / `.r` | Taubin smoothing, 2 passes |
| `SublingualGland_Left` / `_Right` | Z-Anatomy `Sublingual gland.l` / `.r` | Taubin smoothing, 2 passes |
| `FacialSkeleton_Context` | Z-Anatomy `Mandible`, `Maxilla.l/.r`, `Zygomatic bone.l/.r`, `Nasal bone.l/.r`, `Hyoid bone`, `Temporal bone.l/.r` | Merged into one mesh. Context only (`extras.context: true`). |
| `SkinOfHead_Context` | BodyParts3D FJ2810 ("skin"), outer surface only | Cropped and registered as described below. Taubin smoothing, 2 passes. Context only. |

**Context meshes.** Nodes with `extras.context: true` are not part of the specimen. They
are there so the glands can be read against the face and jaw. The loader
(`app/lib/three/loaders.ts`) draws them as see-through shells with no depth writes and a
rim (Fresnel) falloff. They carry no hotspots, are hidden by the Isolate tool, and are
ignored by picking and the wireframe toggle. Their material alpha (skin 0.40, bone 0.42)
is the opacity at the silhouette. Face-on, the shader keeps 18 % of it.

**Registering BodyParts3D skin to Z-Anatomy.** The two datasets share axes but differ in
scale and origin. A uniform scale plus translation was fitted by least squares on the
bounding boxes of seven bones found in both (mandible, frontal, both zygomatic bones,
both maxillae, left temporal): Z-Anatomy (mm) = 0.97649 × BodyParts3D (mm) +
(0.71, 85.75, 107.88). Residual RMS 0.66 mm, max 2.4 mm.

**Skin crop (display only, not anatomical).** The full-body skin was cut open (no caps) by
the planes z = 1465 mm (upper neck) and z = 1650 mm (above the brows), |x| ≤ 95 mm, and
y ≤ 60 mm (just behind the ears), all in the Z-Anatomy frame. The result is a face mask
that keeps the ears and the whole parotid region. Only the outer skin shell was kept.
BodyParts3D also has an inner skin layer 2–4 mm deeper, and it was left out.

**Hotspots.** The model now fits the head, not the glands alone, into the viewer's frame.
Because of that, the salivary-gland hotspot positions in `app/lib/anatomy-data.ts` were
remapped by the same change of frame.

## spleen.glb, anus.glb — derived from assets already in the project

Built by `scripts/organ-models/derive.mjs` (`node scripts/organ-models/derive.mjs "my models"
public/models`). It reads its sources and never writes to them. Both files are in metres,
re-centred on their bounding box, quantised and meshopt-compressed, like the other models.

| File | Node | Source | Notes |
| --- | --- | --- | --- |
| spleen.glb | `Spleen` | `my models/male_body.glb`: `VH_M_diaphragmatic_surface_of_spleen`, `VH_M_gastric_surface_of_spleen`, `VH_M_renal_surface_of_spleen`, `VH_M_colic_surface_of_spleen`, `VH_M_hilum_of_spleen` | The five surface patches welded into one surface, simplified to 45 %. 136 × 119 × 120 mm. |
| spleen.glb | `SplenicArtery`, `SplenicVein` | `VH_M_splenic_artery`, `VH_M_splenic_vein` (same file) | Simplified to 35 %. |
| anus.glb | `ExternalAnalSphincter_Left` / `_Right` | `rectum.glb`, i.e. BodyParts3D FJ2543 / FJ2548 | Unchanged meshes. The ring is 35 × 33 mm. |
| anus.glb | `DistalRectum_Context` | `rectum.glb` rectum mesh (BodyParts3D FJ2571) | Cropped to the part up to 12 mm above the sphincter. Context only (`extras.context: true`, alpha 0.35). |

**Spleen:** this is the VH male's own spleen, the same one the male body shows. Its source
and licence are those of the VH body files ("To confirm" below).

**Anus:** no source checked has an anus or anal-canal mesh: not BodyParts3D, not Z-Anatomy,
and not the HuBMAP CCF bodies in `my models`. So the anus model is the BodyParts3D external
anal sphincter that `rectum.glb` already contained. The anus is the opening at the lower end
of this ring, and the anal canal is the passage through it. The rectum is included only as a
translucent landmark. The model is not a copy of the rectum, and it contains no invented
geometry. Like `pharynx.glb`, the file is turned 180 deg about +Y (posterior presentation:
patient-left is -X), so the default front view shows the ring from behind rather than
through the rectum. `register.mjs` undoes this turn in the bodies. It is BodyParts3D, © The Database Center for Life Science,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified (subset and crop) for
Anatomy Atelier. `rectum.glb` is unchanged and still contains the same sphincter.

## body/male.glb, body/female.glb: full-body explorer

**Source:** the project-supplied `my models/male_body.glb` (154 MB) and
`my models/female_body.glb` (212 MB). The build reads these files but never modifies them.
They were exported with "babylon.js glTF exporter for Autodesk MAYA 2023.2". Node names
(`VH_M_*`, `VH_F_*`, `Allen_*`, `Yao_lymph_node`) match the HuBMAP CCF 3D Reference
Object Library "Visible Human" male and female bodies, with the Allen Human Reference
Atlas brain. The CCF library is published under CC BY 4.0.
**To confirm:** the source and licence of these specific files are not stated in them. Record
the download page and the attribution wording here before publishing.

**Inspection (2026-12-07).** Units are metres, +Y up, +Z anterior, +X patient-left, which
is already the convention of the organ models, so no axis change was made. Male: 1.83 m
tall, 849 meshes, about 4.0 M triangles. Female: 1.67 m tall, 888 meshes, about 5.6 M
triangles, modelled about 0.06 m further back in z (all her organs sit inside her own skin).
Organs that exist in the source bodies use their true in-body positions. Five organs do not
exist there and are placed from the app's own standalone models instead (see "Placed
organs" below).

**Build:** `scripts/body-models/build.mjs` (run with `npm run models:body`). The
region-to-source mapping is in `scripts/body-models/regions.json`. For each region the
build takes the listed source nodes with their subtrees, welds and simplifies each mesh
with meshoptimizer, merges the region into one mesh and tags its node
`extras.region = <OrganId>`. Where the source nests inner structures, only the outer
surface is used, so picking hits what is visible:

| Region (OrganId) | Male source | Female source | Triangles (M / F) |
| --- | --- | --- | --- |
| brain | `Allen_brain` cortex, cerebellum, brainstem (inner nuclei, ventricles, white matter excluded) | same | 56.5 k / 56.5 k |
| eyeball | `VH_M_sclera_L/R`, `VH_M_cornea_L/R` | `VH_F_` same | 8.8 k / 8.8 k |
| heart | `VH_M_cardiac_chamber` | `VH_F_cardiac_chamber` | 15.0 k / 7.3 k |
| lungs | `VH_M_lungs` | `VH_F_lungs` | 11.6 k / 22.0 k |
| liver | `VH_M_liver_capsule` | `VH_F_capsule_of_the_liver` | 8.4 k / 9.0 k |
| gallbladder | `VH_M_gallbladder` | `VH_F_gallbladder` | 1.2 k / 1.4 k |
| pancreas | `VH_M_pancreas` | `VH_F_pancreas` | 11.7 k / 3.8 k |
| kidneys | `VH_M_kidney_capsule_L/R` | `VH_F_kidney_capsule_L/R` | 7.2 k / 7.5 k |
| small-intestine | `VH_M_small_intestine` (duodenum, jejunum, ileum) | `VH_F_small_intestine` | 12.4 k / 15.5 k |
| large-intestine | `VH_M_colon` minus rectum and appendix | `VH_F_colon` minus same | 16.0 k / 9.2 k |
| spleen | `VH_M_spleen` (its five surface patches, welded: `weld: true`) | `VH_F_spleen` | 16.9 k / 8.5 k |
| rectum | `VH_M_rectum` | `VH_F_rectum` | 1.9 k / 1.9 k |
| appendix | `VH_M_vermiform_appendix` | `VH_F_vermiform_appendix` | 0.2 k / 0.3 k |
| skin (translucent shell) | `VH_M_skin` | `VH_F_skin` | 29.7 k / 61.2 k |
| salivary-glands | placed: `salivary-glands.glb` (glands only, not its face context) | same, own fit | 2.1 k / 2.1 k |
| pharynx | placed: `pharynx.glb` (simplified to 30 %) | same, own fit | 22.0 k / 22.0 k |
| esophagus | placed: `esophagus.glb` | same, own fit | 0.6 k / 0.6 k |
| stomach | placed: `stomach.glb` | same, own fit | 1.8 k / 1.8 k |
| anus | placed: `anus.glb` (sphincter ring only, not its rectum context) | same, own fit | 0.7 k / 0.7 k |

`Reference_Anatomy` (`extras.context`, not selectable) holds the skeleton (pelvis,
vertebrae, lower limb), urinary bladder, thymus, tracheobronchial tree and larynx. (The
spleen was in this shell until it became a selectable region.)
It is drawn as a faint shell for orientation only. Left out entirely: blood vessels, spinal
cord, eye internals, reproductive organs, mammary glands, lymph nodes, and the female
`VH_F_placenta`. The placenta is a standalone reference organ that extends outside the
female skin (z up to 0.233 m, skin to 0.107 m), so it does not belong to this body.

Output: male 1.85 MB, female 2.04 MB. Both are quantised and meshopt-compressed.
`tests/body-models.test.mjs` checks that the GLB regions, `regions.json` and
`app/lib/body-data.ts` agree, and that the placed organs below keep their anatomical order.

### Placed organs: salivary glands, pharynx, oesophagus, stomach, anus

These have no node in either source body (only the liver's "gastric" / "oesophageal"
impressions and the spleen's "gastric surface" record where the stomach and oesophagus
lay). Their body regions are therefore the app's existing standalone models, unchanged
on disk, baked into each body with a per-body placement fitted by
`scripts/body-models/register.mjs` and written to `regions.json`
(`regions.<organ>.place.<sex>`, plus `bend.<sex>` for the oesophagus). `build.mjs`
applies them. The matrices are fitted, not hand-set: do not edit them, re-run the script.

**Why a fit was needed.** The standalone models were re-centred on their own bounding box
when they were converted, so their source position is lost; `pharynx.glb` is also turned
180 deg about +Y (posterior presentation), which must be undone in the body (+X is
patient-right and +Z posterior in that file). The two VH bodies do not share a frame (the
female is about 0.06 m further back, her head is flexed further forward and she is
pregnant), so one body's coordinates cannot be copied to the other.

**Method.**

1. Each standalone model is mapped back to its source frame (BodyParts3D or Z-Anatomy;
   BodyParts3D joins Z-Anatomy through a similarity fitted on seven skull bones, 0.66 mm
   RMS). The re-centring offset is recovered node by node and agrees to 0.06 mm.
2. That frame is registered into each VH body by a per-structure, symmetric ICP similarity
   fit on area-sampled surfaces of anatomy both datasets contain, one fit per region:
   face (eyes, C1-C2, hyoid, and the head skin the salivary model was built with, against
   the body's own skin), neck (C1-C6, hyoid, thyroid / cricoid / epiglottic cartilages),
   neck-thorax (C5-T11, larynx, trachea, lungs), abdomen (T9-T12, liver, spleen,
   pancreas, kidneys, duodenum) and pelvis (sacrum, coccyx, both hip bones against the VH
   ilium + ischium + pubis, and the BodyParts3D rectum against the VH rectum). Bone landmarks fit to 1-10 mm RMS (female abdomen
   7-18 mm: her pregnancy displaces the upper abdomen).
3. Stomach: moved from the abdomen fit to touch that body's liver gastric impression and
   splenic gastric surface, with its pylorus on that body's duodenum, while staying out of
   the liver, lungs, heart, spleen, kidneys, pancreas and bowel (signed-depth grid with
   3-axis ray voting; open source meshes such as the female liver capsule are capped).
4. Oesophagus: its ends are pinned to the placed pharynx's lower opening and the placed
   stomach's cardia (the two joints BodyParts3D itself shares). It may lengthen along its
   own axis, and is gently bent (cross-sections shifted sideways; ends and calibre kept)
   so it runs behind the trachea (an open tube in both sources, modelled as a chain of
   balls) and in front of the spine, against the liver's oesophageal groove.
5. Anus: after the pelvis fit, the BodyParts3D sphincter sits about 5 cm above the VH
   ischial tuberosities, too high for a body whose anal verge is at tuberosity level. It
   is therefore pinned to each body's own anatomy. The axis of the last 3 cm of that body's
   rectum is traced to where it leaves the skin; that point is the anal verge. The ring's
   own axis (its normal) is turned onto the rectal axis by the smallest rotation, keeping
   the pelvis fit's scale. The ring's lower opening is then moved to the verge and drawn in
   1 mm at a time until the whole ring is under the skin.

**Result (measured on the built GLBs, `register.mjs` report + independent checks).**

| | Male | Female |
| --- | --- | --- |
| Salivary glands | under the skin, parotids lateral at C1-C3 level, ~17 mm deep | same, ~17 mm deep |
| Pharynx | back wall 2-5 mm in front of C2-C5 bodies; top above C1; ends at the cricoid | 1-5 mm; same |
| Oesophagus | joins pharynx 1 mm / cardia 4 mm; behind trachea; no vertebra, heart, lung, trachea or liver overlap; bend <= 4.8 mm | joins 1 mm / 6 mm; behind trachea; no vertebra overlap; touches the liver groove (<= 2.7 mm) and the back of the heart; bend <= 13.8 mm; calibre x0.91, length x1.15 |
| Anus | midline (x 1 mm); opening 2 mm inside the verge; ring overlaps the end of the rectum (the rectum reaches to 6 mm of the skin); turned 31 deg onto the rectal axis; no bone overlap, 36 mm from the ischial tuberosities | midline (x -4 mm); opening 5 mm inside the verge; her rectum stops 33 mm above the skin, so about 2 cm between the ring and her rectum is empty (no anal canal in her body); turned 34 deg; no bone overlap |
| Spleen (body's own) | 42 mm lateral of and 70 mm behind the stomach centre, above the left kidney, 36 mm or more under the skin; no overlap | 44 mm lateral, 68 mm behind; 14 mm or more under the skin; the placed stomach's greater curvature overlaps it by up to 10 mm (pregnancy-displaced upper abdomen) |
| Stomach | 89 % on the patient's left; 7 mm from the liver impression, 8 mm from the splenic surface; pylorus 5 mm from duodenum; 1 % deeper than 4.5 mm into a neighbour | 82 % left; 7 / 15 mm; pylorus 12 mm; 4 % deeper than 4.5 mm into a neighbour |

**Limitations.** These are registrations of another individual's organs (BodyParts3D /
Z-Anatomy), not the VH subjects' own stomach, oesophagus, pharynx or glands, so expect
centimetre-level, not millimetre-level, agreement with the real anatomy of each body,
most in the female upper abdomen. The re-run needs the BodyParts3D OBJs and Z-Anatomy
meshes, which are downloads, not part of this repo (see the script header).

**Licence of the body files.** `pharynx.glb` and `salivary-glands.glb` are CC BY-SA 4.0
(Z-Anatomy), so with them inside, **`body/male.glb` and `body/female.glb` must also be
distributed under CC BY-SA 4.0**, with the Z-Anatomy and BodyParts3D attributions given
above, in addition to whatever the VH source files require (still to confirm, see above).

`my models/Mouth_Oral_Cavity_Pharynx 2.glb` (25 MB, Blender export) was inspected and not
used. It is a sagittal teaching diagram: a `DiagramBoard`, a `HeadSilhouette`, about 30
English text labels with leader lines baked in as meshes, and its own 1:100 frame
(`S0.01`). It is not registered to either body. Its English-only baked labels would also
bypass the app's localisation.

## Duodenum

`duodenum.glb` is the named `Duodenum` mesh of `small-intestine.glb` (BodyParts3D 4.0, FJ2573),
copied without changes by `node scripts/organ-models/duodenum.mjs public/models`. Licence and
attribution are the same as for `small-intestine.glb`. The full-body models have no separate
duodenum region; there it is part of the small intestine.

## Requested but not added

- **Anal canal lining and internal anal sphincter:** None of the open sources checked has
  either one. BodyParts3D, Z-Anatomy and the HuBMAP CCF reference organs were checked.
  `anus.glb` (above) is therefore the external anal sphincter ring only. A model with the
  anal canal mucosa, the pectinate line and the internal sphincter would need a new
  source asset. No geometry was made up to fill the gap.
- **Sigmoid colon:** BodyParts3D merges it into "Descending colon" with no boundary. The
  Z-Anatomy object named "Sigmoid colon" turned out, on inspection, to be the BodyParts3D
  rectum. The HuBMAP CCF `VH_M_sigmoid_colon` (CC BY 4.0) is a real, separate segment, but
  it is a smooth loop with no haustra or taeniae. It has not been added yet, pending a
  decision.

## Other models

`brain.glb`, `eyeball.glb`, `heart.glb`, `intestine.glb`, `kidneys.glb`, `lungs.glb`,
`pancreas.glb` and `skin.glb` came before this record, and their source and license are
not documented in the repository. Their node and material names (`tripo_node_*`,
`tripo_material_*`) suggest they were generated with Tripo AI. Add their source and
license here once confirmed.

The previous `liver.glb` (also a `tripo_*` model) was replaced by the BodyParts3D liver
above. It is still in git history.
