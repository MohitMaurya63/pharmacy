require('dotenv').config();
const mongoose = require('mongoose');
const Medicine = require('../models/Medicine');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/pharmacy_pos';

// [name, category, sampleType, turnaroundTime, normalRange, description, price, isCombo]
const LAB_TESTS = [
  // Vitals & Walk-in Medical Store Checkups
  ['BP Checkup (Blood Pressure)', 'Vitals & Checkup', 'Vitals', 'Instant', '120/80 mmHg', 'Quick digital & manual blood pressure reading at store or home.', 50, false],
  ['Blood Sugar Random (Glucometer)', 'Vitals & Checkup', 'Blood', 'Instant', '70 - 140 mg/dL', 'Instant finger-prick random blood glucose test.', 80, false],
  ['Fasting Blood Sugar (FBS)', 'Blood & Pathology', 'Blood', 'Same Day', '70 - 100 mg/dL', '8-10 hours fasting blood glucose test for diabetes screening.', 90, false],
  ['Post Prandial Blood Sugar (PPBS)', 'Blood & Pathology', 'Blood', 'Same Day', '< 140 mg/dL', 'Blood sugar test 2 hours after meal.', 90, false],
  ['Pulse Oximeter (SpO2 + Pulse)', 'Vitals & Checkup', 'Vitals', 'Instant', '95 - 100% SpO2', 'Oxygen saturation & pulse rate screening.', 30, false],
  ['Nebulization Session', 'Vitals & Checkup', 'Other', 'Instant', '10-15 min session', 'Respiratory nebulization service with sterile mask.', 60, false],
  ['BMI & Body Composition Check', 'Vitals & Checkup', 'Vitals', 'Instant', '18.5 - 24.9 kg/m²', 'Height, weight & BMI health checkup.', 40, false],

  // Common Blood & Pathology Tests
  ['CBC (Complete Blood Count)', 'Blood & Pathology', 'Blood', 'Same Day', 'Hb: 12-16 g/dL, WBC: 4k-11k', 'Complete blood picture including Hemoglobin, RBC, WBC & Platelets.', 300, false],
  ['Hemoglobin (Hb) Test', 'Blood & Pathology', 'Blood', 'Same Day', '12.0 - 16.0 g/dL', 'Quick anemia & hemoglobin level test.', 120, false],
  ['HbA1c (3-Month Diabetes Average)', 'Blood & Pathology', 'Blood', 'Same Day', '< 5.7% Normal', 'Average blood sugar control over the past 3 months.', 450, false],
  ['Thyroid Profile (T3, T4, TSH)', 'Hormone & Cardiac', 'Blood', '24 Hours', 'TSH: 0.4 - 4.0 mIU/L', 'Complete thyroid function screening.', 450, false],
  ['TSH (Thyroid Stimulating Hormone)', 'Hormone & Cardiac', 'Blood', 'Same Day', '0.4 - 4.0 mIU/L', 'Single-marker thyroid check.', 250, false],
  ['Lipid Profile (Cholesterol)', 'Hormone & Cardiac', 'Blood', '24 Hours', 'Total Chol < 200 mg/dL', 'Total Cholesterol, HDL, LDL, VLDL & Triglycerides.', 500, false],
  ['LFT (Liver Function Test)', 'Blood & Pathology', 'Blood', '24 Hours', 'SGOT/SGPT < 40 U/L', 'Bilirubin, SGOT, SGPT, Alkaline Phosphatase & Albumin.', 550, false],
  ['KFT (Kidney Function Test)', 'Blood & Pathology', 'Blood', '24 Hours', 'Creatinine: 0.6 - 1.2 mg/dL', 'Urea, Creatinine, Uric Acid & Electrolytes.', 500, false],
  ['Serum Uric Acid', 'Blood & Pathology', 'Blood', 'Same Day', '3.5 - 7.2 mg/dL', 'Gout & joint pain screening.', 180, false],
  ['Vitamin D (25-OH)', 'Hormone & Cardiac', 'Blood', '24 Hours', '30 - 100 ng/mL', 'Vitamin D3 deficiency test for bone & immunity health.', 799, false],
  ['Vitamin B12 Test', 'Hormone & Cardiac', 'Blood', '24 Hours', '200 - 900 pg/mL', 'Vitamin B12 level check for nerve & energy health.', 650, false],
  ['ECG (12-Lead Electrocardiogram)', 'Hormone & Cardiac', 'Vitals', 'Instant', 'Normal Sinus Rhythm', 'Heart rhythm & cardiac screening.', 350, false],

  // Fever, Rapid Kits & Urine
  ['Typhoid (Widal Test)', 'Fever & Rapid Kit', 'Blood', 'Same Day', 'Negative (< 1:80)', 'Rapid typhoid fever screening.', 250, false],
  ['Dengue NS1 Antigen', 'Fever & Rapid Kit', 'Blood', 'Same Day', 'Negative', 'Early dengue fever antigen detection.', 600, false],
  ['Malaria Parasite Rapid Card', 'Fever & Rapid Kit', 'Blood', 'Same Day', 'Negative', 'Rapid P. vivax & P. falciparum malaria screening.', 250, false],
  ['CRP (C-Reactive Protein)', 'Fever & Rapid Kit', 'Blood', 'Same Day', '< 6 mg/L', 'Infection & inflammation marker.', 400, false],
  ['Urine Routine & Microscopy', 'Urine & Stool', 'Urine', 'Same Day', 'pH: 4.5-8.0, Sugar/Alb: Nil', 'Complete urine analysis for UTI & kidney health.', 150, false],
  ['Urine Pregnancy Test (UPT)', 'Urine & Stool', 'Urine', 'Instant', 'Negative / Positive', 'Rapid urine HCG test.', 100, false],

  // Value Health Packages (Combos)
  ['Basic Fever Panel (Combo)', 'Health Packages', 'Blood', 'Same Day', 'CBC + Malaria + Typhoid + Dengue NS1', 'Includes: CBC, Malaria, Typhoid (Widal), Dengue NS1.', 999, true],
  ['Diabetes Care Package (Combo)', 'Health Packages', 'Blood', 'Same Day', 'FBS + PPBS + HbA1c + KFT + Urine', 'Includes: FBS, PPBS, HbA1c, KFT & Urine Routine.', 1199, true],
  ['Senior Citizen Health Checkup (Combo)', 'Health Packages', 'Blood', '24 Hours', 'CBC + LFT + KFT + Lipid + Sugar + ECG', 'Complete preventive package for seniors.', 1499, true],
  ['Full Body Checkup Master (Combo)', 'Health Packages', 'Blood', '24 Hours', 'CBC + LFT + KFT + Lipid + Thyroid + HbA1c + Vit D', 'Comprehensive 60+ parameter full body package.', 1999, true],
];

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  let inserted = 0;
  let skipped = 0;

  for (const [name, category, sampleType, turnaroundTime, normalRange, description, price, isCombo] of LAB_TESTS) {
    const existing = await Medicine.findOne({
      name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      itemType: 'service',
    });
    if (existing) {
      skipped++;
      continue;
    }
    await Medicine.create({
      name,
      category,
      itemType: 'service',
      sampleType,
      turnaroundTime,
      normalRange,
      description,
      price,
      mrp: Math.round(price * 1.15),
      isCombo,
      quantity: 0,
    });
    inserted++;
  }

  const totalTests = await Medicine.countDocuments({ itemType: 'service' });
  console.log(`Lab tests seed complete: inserted=${inserted}, skipped=${skipped}, totalLabTests=${totalTests}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Lab test seed failed:', err);
  process.exit(1);
});
