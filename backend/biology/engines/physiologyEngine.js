/** Vital signs during physiology experiments and procedures, built on the heart and lung models. */
import * as cardiac from "./cardiac.js";
import * as respiratory from "./respiratory.js";
export { cardiac, respiratory };
export const vitals = () => ({ heartRate: 72, systolic: 120, diastolic: 80, spo2: 98, temperature: 36.8, bloodLoss: 0, status: "Stable" });
/** Moves the vital signs towards what blood loss (mL, 70 kg adult) and stress (0..1) would cause. */
export function stepVitals(v, { stress = 0, bleeding = 0 }, dt) {
  v.bloodLoss = Math.min(2500, v.bloodLoss + bleeding * dt);
  const f = v.bloodLoss / 5000, k = 1 - Math.exp(-dt * 0.8), to = (key, x) => { v[key] += (x - v[key]) * k; };
  to("heartRate", 72 + 22 * stress + 190 * f); to("systolic", 120 + 14 * stress - 190 * Math.max(0, f - 0.1)); to("diastolic", 80 + 6 * stress - 110 * Math.max(0, f - 0.15)); to("spo2", 98 - 14 * Math.max(0, f - 0.2)); to("temperature", 36.8 - 2 * f);
  v.status = f > 0.3 ? "Critical" : f > 0.15 ? "Unstable" : "Stable";
  return v;
}
