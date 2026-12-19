require('dotenv').config();
const mongoose = require('mongoose');
const Medicine = require('../models/Medicine');
const MedicineBatch = require('../models/MedicineBatch');
const Supplier = require('../models/Supplier');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/pharmacy_pos';

// Helper to build compact item tuples: [name, category, manufacturer, genericSalt, mrp, price, packType, unitsPerPack, scheduleType, qty]
const CATALOG = [
  // 1. Analgesics (Fever, Pain & Muscle)
  ['Dolo 650 Tablet', 'Analgesics', 'Micro Labs Ltd', 'Paracetamol IP 650mg', 34, 30, 'Strip', 15, 'OTC', 140],
  ['Crocin Advance 500mg', 'Analgesics', 'GSK Pharmaceuticals', 'Paracetamol 500mg', 25, 22, 'Strip', 15, 'OTC', 110],
  ['Calpol 500mg Tablet', 'Analgesics', 'GSK Pharmaceuticals', 'Paracetamol 500mg', 20, 18, 'Strip', 15, 'OTC', 95],
  ['Calpol 650mg Tablet', 'Analgesics', 'GSK Pharmaceuticals', 'Paracetamol 650mg', 32, 29, 'Strip', 15, 'OTC', 88],
  ['Combiflam Tablet', 'Analgesics', 'Sanofi India', 'Ibuprofen 400mg + Paracetamol 325mg', 46, 42, 'Strip', 20, 'OTC', 120],
  ['Zerodol-SP Tablet', 'Analgesics', 'Ipca Laboratories', 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', 122, 110, 'Strip', 10, 'H', 75],
  ['Zerodol-P Tablet', 'Analgesics', 'Ipca Laboratories', 'Aceclofenac 100mg + Paracetamol 325mg', 65, 58, 'Strip', 10, 'H', 90],
  ['Hifenac-P Tablet', 'Analgesics', 'Intas Pharmaceuticals', 'Aceclofenac 100mg + Paracetamol 325mg', 68, 60, 'Strip', 10, 'H', 64],
  ['Meftal-Spas Tablet', 'Analgesics', 'Blue Cross Labs', 'Mefenamic Acid 250mg + Dicyclomine 10mg', 54, 48, 'Strip', 10, 'H', 82],
  ['Meftal-500 Tablet', 'Analgesics', 'Blue Cross Labs', 'Mefenamic Acid 500mg', 42, 38, 'Strip', 10, 'H', 50],
  ['Saridon Tablet', 'Analgesics', 'Bayer Pharmaceuticals', 'Paracetamol + Propyphenazone + Caffeine', 48, 44, 'Strip', 10, 'OTC', 130],
  ['Disprin Effervescent Tablet', 'Analgesics', 'Reckitt Benckiser', 'Aspirin 325mg', 15, 14, 'Strip', 10, 'OTC', 150],
  ['Brufen 400mg Tablet', 'Analgesics', 'Abbott Healthcare', 'Ibuprofen 400mg', 28, 25, 'Strip', 15, 'OTC', 70],
  ['Flexon Tablet', 'Analgesics', 'Aristo Pharmaceuticals', 'Ibuprofen 400mg + Paracetamol 325mg', 32, 28, 'Strip', 15, 'OTC', 65],
  ['Voveran SR 100 Tablet', 'Analgesics', 'Novartis India', 'Diclofenac Sodium 100mg', 110, 98, 'Strip', 15, 'H', 45],
  ['Nise 100mg Tablet', 'Analgesics', 'Dr. Reddy\'s Labs', 'Nimesulide 100mg', 78, 70, 'Strip', 15, 'H', 55],
  ['Ultracet Tablet', 'Analgesics', 'Janssen', 'Tramadol 37.5mg + Paracetamol 325mg', 165, 148, 'Strip', 15, 'H1', 24],
  ['Moov Pain Relief Spray 50g', 'Analgesics', 'Reckitt Benckiser', 'Diclofenac + Wintergreen Oil + Menthol', 210, 189, 'Bottle', 1, 'OTC', 42],
  ['Volini Pain Relief Gel 30g', 'Analgesics', 'Sun Pharma', 'Diclofenac Diethylamine + Linseed Oil + Menthol', 145, 130, 'Tube', 1, 'OTC', 58],
  ['Omnigel 30g', 'Analgesics', 'Cipla', 'Diclofenac + Methyl Salicylate + Menthol', 130, 115, 'Tube', 1, 'OTC', 62],
  ['Iodex Balm 40g', 'Analgesics', 'GSK Pharmaceuticals', 'Methyl Salicylate + Menthol', 160, 145, 'Jar', 1, 'OTC', 36],
  ['Zandu Balm 25ml', 'Analgesics', 'Emami Ltd', 'Menthol + Gaultheria Oil', 95, 86, 'Jar', 1, 'OTC', 48],
  ['Cyclopam Tablet', 'Analgesics', 'Indoco Remedies', 'Dicyclomine 20mg + Paracetamol 500mg', 58, 52, 'Strip', 10, 'H', 72],
  ['Drotin-M Tablet', 'Analgesics', 'Walter Bushnell', 'Drotaverine 80mg + Mefenamic Acid 250mg', 142, 128, 'Strip', 10, 'H', 40],
  ['Aldigesic-SP Tablet', 'Analgesics', 'Alkem Laboratories', 'Aceclofenac + Paracetamol + Serratiopeptidase', 115, 102, 'Strip', 10, 'H', 4],

  // 2. Antibiotics
  ['Augmentin 625 Duo Tablet', 'Antibiotics', 'GSK Pharmaceuticals', 'Amoxycillin 500mg + Clavulanic Acid 125mg', 223, 205, 'Strip', 10, 'H', 78],
  ['Moxikind-CV 625 Tablet', 'Antibiotics', 'Mankind Pharma', 'Amoxycillin 500mg + Clavulanic Acid 125mg', 185, 165, 'Strip', 10, 'H', 92],
  ['Clavam 625 Tablet', 'Antibiotics', 'Alkem Laboratories', 'Amoxycillin 500mg + Clavulanic Acid 125mg', 208, 188, 'Strip', 10, 'H', 68],
  ['Azithral 500mg Tablet', 'Antibiotics', 'Alembic Pharmaceuticals', 'Azithromycin 500mg', 132, 118, 'Strip', 5, 'H', 85],
  ['Azee 500mg Tablet', 'Antibiotics', 'Cipla', 'Azithromycin 500mg', 128, 115, 'Strip', 5, 'H', 70],
  ['Taxim-O 200mg Tablet', 'Antibiotics', 'Alkem Laboratories', 'Cefixime 200mg', 118, 105, 'Strip', 10, 'H', 66],
  ['Zifi 200mg Tablet', 'Antibiotics', 'FDC Limited', 'Cefixime 200mg', 112, 99, 'Strip', 10, 'H', 74],
  ['Monocef-O 200mg Tablet', 'Antibiotics', 'Aristo Pharmaceuticals', 'Cefpodoxime Proxetil 200mg', 195, 175, 'Strip', 10, 'H', 44],
  ['Gudcef 200mg Tablet', 'Antibiotics', 'Mankind Pharma', 'Cefpodoxime Proxetil 200mg', 175, 158, 'Strip', 10, 'H', 52],
  ['Ciplox 500mg Tablet', 'Antibiotics', 'Cipla', 'Ciprofloxacin 500mg', 48, 43, 'Strip', 10, 'H', 80],
  ['Oflox-OZ Tablet', 'Antibiotics', 'Cipla', 'Ofloxacin 200mg + Ornidazole 500mg', 135, 120, 'Strip', 10, 'H', 65],
  ['Norflox-TZ Tablet', 'Antibiotics', 'Cipla', 'Norfloxacin 400mg + Tinidazole 600mg', 88, 78, 'Strip', 10, 'H', 75],
  ['Metrogyl 400mg Tablet', 'Antibiotics', 'JB Chemicals', 'Metronidazole 400mg', 24, 22, 'Strip', 15, 'H', 110],
  ['Doxy-1 L-DR Forte Capsule', 'Antibiotics', 'USV Pvt Ltd', 'Doxycycline 100mg + Lactic Acid Bacillus', 96, 86, 'Strip', 10, 'H', 54],
  ['Mox 500mg Capsule', 'Antibiotics', 'Sun Pharma', 'Amoxycillin 500mg', 105, 94, 'Strip', 15, 'H', 60],
  ['Levomac 500mg Tablet', 'Antibiotics', 'Macleods Pharma', 'Levofloxacin 500mg', 98, 88, 'Strip', 10, 'H', 46],
  ['Cefakind 500mg Tablet', 'Antibiotics', 'Mankind Pharma', 'Cefuroxime Axetil 500mg', 340, 305, 'Strip', 10, 'H', 28],
  ['Rifagut 400mg Tablet', 'Antibiotics', 'Sun Pharma', 'Rifaximin 400mg', 360, 325, 'Strip', 10, 'H1', 22],
  ['Septran DS Tablet', 'Antibiotics', 'GSK Pharmaceuticals', 'Sulfamethoxazole 800mg + Trimethoprim 160mg', 42, 38, 'Strip', 10, 'H', 50],
  ['Zocon 150mg Tablet', 'Antibiotics', 'FDC Limited', 'Fluconazole 150mg', 19, 17, 'Strip', 1, 'H', 90],

  // 3. Antacids & Gastro
  ['Pan-D Capsule', 'Antacids & Gastro', 'Alkem Laboratories', 'Pantoprazole 40mg + Domperidone 30mg', 210, 195, 'Strip', 15, 'H', 115],
  ['Pan 40 Tablet', 'Antacids & Gastro', 'Alkem Laboratories', 'Pantoprazole 40mg', 155, 140, 'Strip', 15, 'H', 125],
  ['Pantocid DSR Capsule', 'Antacids & Gastro', 'Sun Pharma', 'Pantoprazole 40mg + Domperidone 30mg', 205, 185, 'Strip', 15, 'H', 88],
  ['Razo-D Capsule', 'Antacids & Gastro', 'Dr. Reddy\'s Labs', 'Rabeprazole 20mg + Domperidone 30mg', 220, 198, 'Strip', 15, 'H', 64],
  ['Omez 20mg Capsule', 'Antacids & Gastro', 'Dr. Reddy\'s Labs', 'Omeprazole 20mg', 62, 58, 'Strip', 20, 'H', 110],
  ['Omez-D Capsule', 'Antacids & Gastro', 'Dr. Reddy\'s Labs', 'Omeprazole 20mg + Domperidone 10mg', 180, 162, 'Strip', 15, 'H', 76],
  ['Rantac 150mg Tablet', 'Antacids & Gastro', 'JB Chemicals', 'Ranitidine 150mg', 42, 38, 'Strip', 30, 'OTC', 95],
  ['Gelusil MPS Liquid 200ml', 'Antacids & Gastro', 'Pfizer Ltd', 'Aluminium Hydroxide + Magnesium Hydroxide + Simethicone', 148, 134, 'Bottle', 1, 'OTC', 52],
  ['Digene Gel Mint 200ml', 'Antacids & Gastro', 'Abbott Healthcare', 'Magaldrate + Simethicone', 155, 140, 'Bottle', 1, 'OTC', 60],
  ['Digene Tablet Mint', 'Antacids & Gastro', 'Abbott Healthcare', 'Magnesium Hydroxide + Simethicone', 26, 24, 'Strip', 15, 'OTC', 140],
  ['Eno Lemon Sachet', 'Antacids & Gastro', 'GSK Pharmaceuticals', 'Svarjiksara + Nimbukamlam', 10, 10, 'Sachet', 1, 'OTC', 200],
  ['Eno Regular Bottle 100g', 'Antacids & Gastro', 'GSK Pharmaceuticals', 'Sodium Bicarbonate + Citric Acid', 155, 142, 'Bottle', 1, 'OTC', 38],
  ['Electral ORS Powder 21.8g', 'Antacids & Gastro', 'FDC Limited', 'Oral Rehydration Salts IP', 22, 20, 'Sachet', 1, 'OTC', 180],
  ['Econorm 250mg Sachet', 'Antacids & Gastro', 'Dr. Reddy\'s Labs', 'Saccharomyces boulardii 250mg', 58, 52, 'Sachet', 1, 'OTC', 85],
  ['Sporlac DS Tablet', 'Antacids & Gastro', 'Sanzyme', 'Lactic Acid Bacillus', 92, 84, 'Strip', 15, 'OTC', 70],
  ['Cremaffin Plus Syrup 200ml', 'Antacids & Gastro', 'Abbott Healthcare', 'Liquid Paraffin + Milk of Magnesia + Sodium Picosulfate', 265, 238, 'Bottle', 1, 'OTC', 34],
  ['Dulcoflex 5mg Tablet', 'Antacids & Gastro', 'Sanofi India', 'Bisacodyl 5mg', 18, 16, 'Strip', 10, 'OTC', 90],
  ['Ondem-4 Tablet', 'Antacids & Gastro', 'Alkem Laboratories', 'Ondansetron 4mg', 52, 46, 'Strip', 10, 'H', 75],
  ['Vomisave-MD 4 Tablet', 'Antacids & Gastro', 'Mankind Pharma', 'Ondansetron 4mg', 48, 43, 'Strip', 10, 'H', 65],
  ['Aristozyme Liquid 200ml', 'Antacids & Gastro', 'Aristo Pharmaceuticals', 'Diastase + Pepsin', 138, 125, 'Bottle', 1, 'OTC', 42],

  // 4. Allergy & Cold
  ['Allegra 120mg Tablet', 'Allergy & Cold', 'Sanofi India', 'Fexofenadine 120mg', 224, 210, 'Strip', 10, 'OTC', 82],
  ['Allegra 180mg Tablet', 'Allergy & Cold', 'Sanofi India', 'Fexofenadine 180mg', 268, 245, 'Strip', 10, 'OTC', 64],
  ['Montair-LC Tablet', 'Allergy & Cold', 'Cipla', 'Montelukast 10mg + Levocetirizine 5mg', 218, 196, 'Strip', 10, 'H', 90],
  ['Montek-LC Tablet', 'Allergy & Cold', 'Sun Pharma', 'Montelukast 10mg + Levocetirizine 5mg', 215, 194, 'Strip', 10, 'H', 74],
  ['Okacet 10mg Tablet', 'Allergy & Cold', 'Cipla', 'Cetirizine 10mg', 22, 20, 'Strip', 10, 'OTC', 140],
  ['Cetzine 10mg Tablet', 'Allergy & Cold', 'GSK Pharmaceuticals', 'Cetirizine 10mg', 24, 22, 'Strip', 10, 'OTC', 110],
  ['Levocet 5mg Tablet', 'Allergy & Cold', 'Hetero Healthcare', 'Levocetirizine 5mg', 38, 34, 'Strip', 10, 'OTC', 85],
  ['Sinarest New Tablet', 'Allergy & Cold', 'Centaur Pharmaceuticals', 'Paracetamol + Phenylephrine + Chlorpheniramine', 72, 65, 'Strip', 10, 'OTC', 105],
  ['Cheston Cold Tablet', 'Allergy & Cold', 'Cipla', 'Cetirizine + Phenylephrine + Paracetamol', 58, 52, 'Strip', 10, 'OTC', 95],
  ['Vicks Action 500 Advanced', 'Allergy & Cold', 'Procter & Gamble', 'Paracetamol + Phenylephrine + Caffeine', 64, 58, 'Strip', 10, 'OTC', 120],
  ['D-Cold Total Tablet', 'Allergy & Cold', 'Reckitt Benckiser', 'Paracetamol + Phenylephrine + Caffeine', 55, 50, 'Strip', 10, 'OTC', 88],
  ['Ascoril LS Syrup 100ml', 'Allergy & Cold', 'Glenmark Pharma', 'Levosalbutamol + Ambroxol + Guaiphenesin', 128, 115, 'Bottle', 1, 'H', 62],
  ['Benadryl Cough Formula 150ml', 'Allergy & Cold', 'Johnson & Johnson', 'Diphenhydramine + Ammonium Chloride', 142, 128, 'Bottle', 1, 'OTC', 54],
  ['Grilinctus Syrup 100ml', 'Allergy & Cold', 'Franco-Indian', 'Dextromethorphan + Chlorpheniramine', 135, 122, 'Bottle', 1, 'H', 48],
  ['Alex Syrup 100ml', 'Allergy & Cold', 'Glenmark Pharma', 'Phenylephrine + Chlorpheniramine + Dextromethorphan', 129, 116, 'Bottle', 1, 'H', 56],
  ['Corex DX Syrup 100ml', 'Allergy & Cold', 'Pfizer Ltd', 'Chlorpheniramine + Dextromethorphan', 148, 134, 'Bottle', 1, 'H', 40],
  ['Otrivin Oxy Fast Relief 10ml', 'Allergy & Cold', 'GSK Pharmaceuticals', 'Oxymetazoline 0.05%', 105, 95, 'Bottle', 1, 'OTC', 45],
  ['Nasivion Classic Adult 10ml', 'Allergy & Cold', 'Procter & Gamble', 'Oxymetazoline 0.05%', 98, 88, 'Bottle', 1, 'OTC', 42],
  ['Asthalin Inhaler 100mcg', 'Allergy & Cold', 'Cipla', 'Salbutamol 100mcg', 168, 152, 'Inhaler', 1, 'H', 35],
  ['Foracort 200 Inhaler', 'Allergy & Cold', 'Cipla', 'Formoterol 6mcg + Budesonide 200mcg', 420, 380, 'Inhaler', 1, 'H', 24],

  // 5. Cardiology (BP, Heart & Cholesterol)
  ['Telma 40 Tablet', 'Cardiology', 'Glenmark Pharma', 'Telmisartan 40mg', 228, 205, 'Strip', 15, 'H', 78],
  ['Telma-H Tablet', 'Cardiology', 'Glenmark Pharma', 'Telmisartan 40mg + Hydrochlorothiazide 12.5mg', 268, 242, 'Strip', 15, 'H', 64],
  ['Telmikind 40 Tablet', 'Cardiology', 'Mankind Pharma', 'Telmisartan 40mg', 95, 86, 'Strip', 10, 'H', 88],
  ['Amlong 5mg Tablet', 'Cardiology', 'Micro Labs Ltd', 'Amlodipine 5mg', 42, 38, 'Strip', 15, 'H', 110],
  ['Stamlo 5mg Tablet', 'Cardiology', 'Dr. Reddy\'s Labs', 'Amlodipine 5mg', 78, 70, 'Strip', 15, 'H', 72],
  ['Atorva 10mg Tablet', 'Cardiology', 'Zydus Cadila', 'Atorvastatin 10mg', 105, 94, 'Strip', 15, 'H', 90],
  ['Atorva 20mg Tablet', 'Cardiology', 'Zydus Cadila', 'Atorvastatin 20mg', 215, 194, 'Strip', 15, 'H', 55],
  ['Rosuvas 10mg Tablet', 'Cardiology', 'Sun Pharma', 'Rosuvastatin 10mg', 238, 214, 'Strip', 15, 'H', 62],
  ['Ecosprin 75mg Tablet', 'Cardiology', 'USV Pvt Ltd', 'Aspirin 75mg', 5, 5, 'Strip', 14, 'H', 160],
  ['Ecosprin AV 75 Capsule', 'Cardiology', 'USV Pvt Ltd', 'Aspirin 75mg + Atorvastatin 10mg', 68, 61, 'Strip', 15, 'H', 85],
  ['Clopitab-A 75 Capsule', 'Cardiology', 'Lupin Ltd', 'Clopidogrel 75mg + Aspirin 75mg', 112, 100, 'Strip', 15, 'H', 60],
  ['Metpure-XL 25 Tablet', 'Cardiology', 'Emcure Pharma', 'Metoprolol Succinate 25mg', 118, 106, 'Strip', 15, 'H', 52],
  ['Concor 5mg Tablet', 'Cardiology', 'Merck', 'Bisoprolol 5mg', 125, 112, 'Strip', 10, 'H', 44],
  ['Lasix 40mg Tablet', 'Cardiology', 'Sanofi India', 'Furosemide 40mg', 18, 16, 'Strip', 15, 'H', 75],
  ['Dytor 10mg Tablet', 'Cardiology', 'Cipla', 'Torsemide 10mg', 95, 85, 'Strip', 15, 'H', 50],
  ['Cardace 5mg Capsule', 'Cardiology', 'Sanofi India', 'Ramipril 5mg', 145, 130, 'Strip', 15, 'H', 48],
  ['Sorbitrate 5mg Tablet', 'Cardiology', 'Abbott Healthcare', 'Isosorbide Dinitrate 5mg', 42, 38, 'Strip', 50, 'H', 40],
  ['Thyronorm 50mcg Tablet', 'Cardiology', 'Abbott Healthcare', 'Thyroxine Sodium 50mcg', 135, 122, 'Bottle', 120, 'H', 55],
  ['Thyronorm 25mcg Tablet', 'Cardiology', 'Abbott Healthcare', 'Thyroxine Sodium 25mcg', 115, 104, 'Bottle', 120, 'H', 48],
  ['Eltroxin 50mcg Tablet', 'Cardiology', 'GSK Pharmaceuticals', 'Levothyroxine 50mcg', 112, 100, 'Bottle', 100, 'H', 42],

  // 6. Diabetes Care
  ['Glycomet-GP 1 Tablet', 'Diabetes Care', 'USV Pvt Ltd', 'Glimepiride 1mg + Metformin 500mg', 152, 138, 'Strip', 15, 'H', 92],
  ['Glycomet-GP 2 Tablet', 'Diabetes Care', 'USV Pvt Ltd', 'Glimepiride 2mg + Metformin 500mg', 215, 194, 'Strip', 15, 'H', 80],
  ['Glycomet 500 SR Tablet', 'Diabetes Care', 'USV Pvt Ltd', 'Metformin 500mg SR', 45, 40, 'Strip', 20, 'H', 120],
  ['Glimisave M1 Tablet', 'Diabetes Care', 'Eris Lifesciences', 'Glimepiride 1mg + Metformin 500mg', 125, 112, 'Strip', 15, 'H', 66],
  ['Glimisave M2 Tablet', 'Diabetes Care', 'Eris Lifesciences', 'Glimepiride 2mg + Metformin 500mg', 168, 150, 'Strip', 15, 'H', 58],
  ['Galvus Met 50/500 Tablet', 'Diabetes Care', 'Novartis India', 'Vildagliptin 50mg + Metformin 500mg', 345, 310, 'Strip', 15, 'H', 42],
  ['Janumet 50/500 Tablet', 'Diabetes Care', 'MSD Pharma', 'Sitagliptin 50mg + Metformin 500mg', 395, 355, 'Strip', 15, 'H', 36],
  ['Jalra-M 50/500 Tablet', 'Diabetes Care', 'USV Pvt Ltd', 'Vildagliptin 50mg + Metformin 500mg', 285, 256, 'Strip', 15, 'H', 44],
  ['Amaryl 1mg Tablet', 'Diabetes Care', 'Sanofi India', 'Glimepiride 1mg', 128, 115, 'Strip', 30, 'H', 48],
  ['Human Mixtard 30/70 Vial 10ml', 'Diabetes Care', 'Novo Nordisk', 'Insulin Isophane + Soluble Insulin', 185, 168, 'Vial', 1, 'H', 22],
  ['Lantus SoloStar Pen 3ml', 'Diabetes Care', 'Sanofi India', 'Insulin Glargine 100 IU/ml', 720, 650, 'Pen', 1, 'H', 16],
  ['Accu-Chek Active Strips (50s)', 'Diabetes Care', 'Roche Diabetes', 'Blood Glucose Test Strips', 975, 865, 'Box', 50, 'OTC', 28],
  ['OneTouch Select Plus Strips (25s)', 'Diabetes Care', 'LifeScan', 'Blood Glucose Test Strips', 625, 560, 'Box', 25, 'OTC', 30],
  ['Sugar Free Gold Pellets (500s)', 'Diabetes Care', 'Zydus Wellness', 'Aspartame Low Calorie Sweetener', 295, 265, 'Bottle', 1, 'OTC', 45],
  ['Ensure Diabetes Care Vanilla 400g', 'Diabetes Care', 'Abbott Healthcare', 'Diabetic Nutrition Powder', 795, 725, 'Jar', 1, 'OTC', 18],

  // 7. Vitamins & Supplements
  ['Becosules Z Capsule', 'Vitamins & Supplements', 'Pfizer Ltd', 'Vitamin B-Complex + Vitamin C + Zinc', 58, 54, 'Strip', 20, 'OTC', 140],
  ['Limcee 500mg Chewable', 'Vitamins & Supplements', 'Abbott Healthcare', 'Vitamin C 500mg', 26, 25, 'Strip', 15, 'OTC', 165],
  ['Shelcal 500mg Tablet', 'Vitamins & Supplements', 'Torrent Pharma', 'Calcium 500mg + Vitamin D3 250 IU', 135, 128, 'Strip', 15, 'OTC', 110],
  ['Shelcal HD Tablet', 'Vitamins & Supplements', 'Torrent Pharma', 'Calcium 500mg + Vitamin D3 500 IU', 148, 134, 'Strip', 15, 'OTC', 84],
  ['Neurobion Forte Tablet', 'Vitamins & Supplements', 'Procter & Gamble', 'Vitamin B1 + B6 + B12', 42, 38, 'Strip', 30, 'OTC', 135],
  ['Evion 400mg Capsule', 'Vitamins & Supplements', 'Procter & Gamble', 'Vitamin E 400mg', 38, 35, 'Strip', 10, 'OTC', 120],
  ['Zincovit Tablet', 'Vitamins & Supplements', 'Apex Laboratories', 'Multivitamin + Multiminerals + Grape Seed', 110, 99, 'Strip', 15, 'OTC', 95],
  ['Revital H Capsule (30s)', 'Vitamins & Supplements', 'Sun Pharma', 'Ginseng + Multivitamins + Minerals', 330, 295, 'Bottle', 30, 'OTC', 36],
  ['Supradyn Daily Tablet', 'Vitamins & Supplements', 'Bayer Pharmaceuticals', 'Multivitamin + Zinc + Minerals', 60, 55, 'Strip', 15, 'OTC', 105],
  ['Uprise-D3 60K Capsule', 'Vitamins & Supplements', 'Alkem Laboratories', 'Cholecalciferol 60000 IU', 295, 265, 'Strip', 8, 'OTC', 64],
  ['D-Rise 60K Capsule', 'Vitamins & Supplements', 'USV Pvt Ltd', 'Cholecalciferol 60000 IU', 145, 130, 'Strip', 4, 'OTC', 72],
  ['Calcimax 500 Tablet', 'Vitamins & Supplements', 'Meyer Organics', 'Calcium + Magnesium + Zinc + D3', 320, 288, 'Box', 30, 'OTC', 38],
  ['Autrin Capsule', 'Vitamins & Supplements', 'Pfizer Ltd', 'Iron + Folic Acid + Vitamin B12', 165, 148, 'Bottle', 30, 'OTC', 42],
  ['Orofer XT Tablet', 'Vitamins & Supplements', 'Emcure Pharma', 'Ferrous Ascorbate + Folic Acid', 185, 166, 'Strip', 10, 'OTC', 68],
  ['Dexorange Syrup 200ml', 'Vitamins & Supplements', 'Franco-Indian', 'Ferric Ammonium Citrate + B12 + Folic Acid', 165, 148, 'Bottle', 1, 'OTC', 54],
  ['Protinex Original 250g', 'Vitamins & Supplements', 'Danone Nutricia', 'Hydrolyzed Protein + Vitamins', 410, 375, 'Jar', 1, 'OTC', 26],
  ['Ensure Vanilla 400g', 'Vitamins & Supplements', 'Abbott Healthcare', 'Complete Balanced Nutrition', 710, 645, 'Jar', 1, 'OTC', 22],
  ['Folvite 5mg Tablet', 'Vitamins & Supplements', 'Pfizer Ltd', 'Folic Acid 5mg', 78, 70, 'Strip', 45, 'OTC', 60],
  ['Seven Seas Original Cod Liver Oil (100s)', 'Vitamins & Supplements', 'Procter & Gamble', 'Omega-3 + Vitamin A + D', 360, 325, 'Bottle', 100, 'OTC', 28],
  ['HealthKart Fish Oil 1000mg (60s)', 'Vitamins & Supplements', 'HealthKart', 'Omega-3 EPA + DHA', 499, 449, 'Bottle', 60, 'OTC', 3],

  // 8. Dermatology (Skin, Fungal & Wound Care)
  ['Betadine Ointment 20g', 'Dermatology', 'Win-Medicare', 'Povidone-Iodine 5%', 132, 122, 'Tube', 1, 'OTC', 75],
  ['Betadine Solution 100ml', 'Dermatology', 'Win-Medicare', 'Povidone-Iodine 5% w/v', 128, 115, 'Bottle', 1, 'OTC', 64],
  ['Soframycin Skin Cream 30g', 'Dermatology', 'Sanofi India', 'Framycetin 1% w/w', 58, 52, 'Tube', 1, 'OTC', 95],
  ['Candid-B Cream 20g', 'Dermatology', 'Glenmark Pharma', 'Clotrimazole 1% + Beclometasone', 148, 134, 'Tube', 1, 'H', 68],
  ['Candid Dusting Powder 100g', 'Dermatology', 'Glenmark Pharma', 'Clotrimazole 1% w/w', 155, 140, 'Bottle', 1, 'OTC', 72],
  ['Quadriderm RF Cream 10g', 'Dermatology', 'MSD Pharma', 'Beclometasone + Neomycin + Clotrimazole', 112, 100, 'Tube', 1, 'H', 55],
  ['T-Bact Ointment 5g', 'Dermatology', 'GSK Pharmaceuticals', 'Mupirocin 2% w/w', 138, 124, 'Tube', 1, 'H', 48],
  ['Burnol Antiseptic Cream 20g', 'Dermatology', 'Dr. Morepen', 'Aminacrine + Cetrimide', 78, 70, 'Tube', 1, 'OTC', 62],
  ['Boroline Antiseptic Cream 20g', 'Dermatology', 'GD Pharmaceuticals', 'Boric Acid + Zinc Oxide + Lanolin', 42, 39, 'Tube', 1, 'OTC', 110],
  ['Lacto Calamine Lotion 120ml', 'Dermatology', 'Piramal Pharma', 'Kaolin + Zinc Oxide + Glycerine', 245, 220, 'Bottle', 1, 'OTC', 36],
  ['Cetaphil Gentle Skin Cleanser 125ml', 'Dermatology', 'Galderma', 'Niacinamide + Panthenol', 399, 365, 'Bottle', 1, 'OTC', 28],
  ['Itch Guard Cream 20g', 'Dermatology', 'Reckitt Benckiser', 'Terbinafine + Menthol', 110, 99, 'Tube', 1, 'OTC', 58],
  ['Ring Guard Cream 20g', 'Dermatology', 'Reckitt Benckiser', 'Miconazole + Neomycin', 98, 88, 'Tube', 1, 'OTC', 54],
  ['Silverex Ionic Gel 20g', 'Dermatology', 'Sun Pharma', 'Silver Nitrate 0.2%', 125, 112, 'Tube', 1, 'OTC', 42],
  ['Keto Soap 75g', 'Dermatology', 'Cipla', 'Ketoconazole 2% + Cetrimide', 185, 166, 'Bar', 1, 'OTC', 46],
  ['Scalpe Plus Shampoo 75ml', 'Dermatology', 'Glenmark Pharma', 'Ketoconazole + Zinc Pyrithione', 295, 265, 'Bottle', 1, 'OTC', 32],
  ['Venusia Max Cream 150g', 'Dermatology', 'Dr. Reddy\'s Labs', 'Shea Butter + Aloe + Vitamin E', 540, 485, 'Jar', 1, 'OTC', 20],
  ['Clobetasol GM Cream 15g', 'Dermatology', 'Cipla', 'Clobetasol + Gentamicin + Miconazole', 65, 58, 'Tube', 1, 'H', 50],
  ['Boroplus Antiseptic Cream 40ml', 'Dermatology', 'Emami Ltd', 'Aloe Vera + Neem + Tulsi', 95, 86, 'Tube', 1, 'OTC', 65],
  ['Kailas Jeevan Cream 60g', 'Dermatology', 'ASV Pharma', 'Ayurvedic Multipurpose Cream', 120, 108, 'Jar', 1, 'OTC', 38],

  // 9. Eye & Ear Drops
  ['Refresh Tears Eye Drop 10ml', 'Eye & Ear Drops', 'Allergan India', 'Carboxymethylcellulose 0.5%', 165, 148, 'Bottle', 1, 'OTC', 52],
  ['Moxicip Eye Drop 5ml', 'Eye & Ear Drops', 'Cipla', 'Moxifloxacin 0.5%', 148, 134, 'Bottle', 1, 'H', 44],
  ['Ciplox-D Eye/Ear Drop 10ml', 'Eye & Ear Drops', 'Cipla', 'Ciprofloxacin + Dexamethasone', 28, 25, 'Bottle', 1, 'H', 68],
  ['Itone Eye Drop 10ml', 'Eye & Ear Drops', 'Dey\'s Medical', 'Neem + Tulsi + Honey + Rose Water', 55, 50, 'Bottle', 1, 'OTC', 60],
  ['Otorex Ear Drop 10ml', 'Eye & Ear Drops', 'Zydus Cadila', 'Chlorbutol + Benzocaine + Turpentine Oil', 68, 61, 'Bottle', 1, 'OTC', 42],
  ['Soliwax Ear Drop 10ml', 'Eye & Ear Drops', 'Glenmark Pharma', 'Paradichlorobenzene + Benzocaine', 118, 106, 'Bottle', 1, 'OTC', 38],
  ['I-Kul Plus Eye Drop 10ml', 'Eye & Ear Drops', 'Nicholas Piramal', 'Naphazoline + Chlorpheniramine', 62, 56, 'Bottle', 1, 'OTC', 50],
  ['Systane Ultra Eye Drop 10ml', 'Eye & Ear Drops', 'Alcon Labs', 'Polyethylene Glycol + Propylene Glycol', 460, 415, 'Bottle', 1, 'OTC', 18],

  // 10. Personal & Baby Care
  ['Dettol Antiseptic Liquid 250ml', 'Personal & Baby Care', 'Reckitt Benckiser', 'Chloroxylenol 4.8%', 158, 144, 'Bottle', 1, 'OTC', 65],
  ['Savlon Antiseptic Liquid 200ml', 'Personal & Baby Care', 'ITC Limited', 'Chlorhexidine + Cetrimide', 132, 120, 'Bottle', 1, 'OTC', 55],
  ['Dettol Handwash Original 200ml', 'Personal & Baby Care', 'Reckitt Benckiser', 'Antibacterial Liquid Soap', 99, 90, 'Bottle', 1, 'OTC', 70],
  ['Johnson\'s Baby Powder 200g', 'Personal & Baby Care', 'Johnson & Johnson', 'Purified Talc', 175, 160, 'Bottle', 1, 'OTC', 42],
  ['Johnson\'s Baby Lotion 200ml', 'Personal & Baby Care', 'Johnson & Johnson', 'Glycerine + Coconut Oil', 210, 190, 'Bottle', 1, 'OTC', 36],
  ['Himalaya Baby Massage Oil 200ml', 'Personal & Baby Care', 'Himalaya Wellness', 'Olive Oil + Winter Cherry', 215, 195, 'Bottle', 1, 'OTC', 34],
  ['Gripe Water Woodward\'s 130ml', 'Personal & Baby Care', 'TTK Healthcare', 'Dill Seed Oil + Sarjikakshara', 75, 68, 'Bottle', 1, 'OTC', 48],
  ['Colicaid Drops 15ml', 'Personal & Baby Care', 'Meyer Organics', 'Simethicone + Dill Oil + Fennel Oil', 78, 70, 'Bottle', 1, 'OTC', 52],
  ['Pampers Active Baby Pants M (22s)', 'Personal & Baby Care', 'Procter & Gamble', 'Baby Diapers Medium', 399, 359, 'Pack', 22, 'OTC', 24],
  ['Cerelac Wheat Apple 300g', 'Personal & Baby Care', 'Nestle India', 'Stage 1 Infant Cereal', 295, 275, 'Box', 1, 'OTC', 28],
  ['Whisper Ultra Clean XL+ (15s)', 'Personal & Baby Care', 'Procter & Gamble', 'Sanitary Pads', 185, 168, 'Pack', 15, 'OTC', 45],
  ['Stayfree Secure XL (18s)', 'Personal & Baby Care', 'Johnson & Johnson', 'Sanitary Pads', 165, 150, 'Pack', 18, 'OTC', 48],
  ['Prega News Pregnancy Test Kit', 'Personal & Baby Care', 'Mankind Pharma', 'HCG Urine Test Strip', 60, 55, 'Kit', 1, 'OTC', 85],
  ['Durex Extra Time Condoms (10s)', 'Personal & Baby Care', 'Reckitt Benckiser', 'Natural Rubber Latex', 240, 215, 'Pack', 10, 'OTC', 40],
  ['Manforce 1500 Dots (10s)', 'Personal & Baby Care', 'Mankind Pharma', 'Dotted Condoms', 120, 108, 'Pack', 10, 'OTC', 52],
  ['Himalaya Neem Face Wash 100ml', 'Personal & Baby Care', 'Himalaya Wellness', 'Neem + Turmeric', 165, 148, 'Tube', 1, 'OTC', 44],
  ['VWash Plus Intimate Hygiene 100ml', 'Personal & Baby Care', 'Glenmark Pharma', 'Lactic Acid 3.5 pH', 195, 175, 'Bottle', 1, 'OTC', 30],
  ['Nicotex 2mg Mint Chewing Gum (9s)', 'Personal & Baby Care', 'Cipla', 'Nicotine Polacrilex 2mg', 108, 98, 'Strip', 9, 'OTC', 38],

  // 11. First Aid & Surgical
  ['Band-Aid Washproof (20 Strips)', 'First Aid & Surgical', 'Johnson & Johnson', 'Adhesive Medicated Bandage', 60, 55, 'Box', 20, 'OTC', 85],
  ['Hansaplast Washproof (20s)', 'First Aid & Surgical', 'Beiersdorf', 'First Aid Adhesive Strips', 55, 50, 'Box', 20, 'OTC', 78],
  ['Absorbent Cotton Roll 100g', 'First Aid & Surgical', 'Romsons', 'Sterilized Cotton Wool IP', 75, 68, 'Roll', 1, 'OTC', 60],
  ['Crepe Bandage 10cm x 4m', 'First Aid & Surgical', '3M / Dynaplast', 'Elastic Cotton Compression Bandage', 145, 130, 'Roll', 1, 'OTC', 45],
  ['3M Micropore Surgical Tape 1 Inch', 'First Aid & Surgical', '3M India', 'Hypoallergenic Paper Tape', 85, 76, 'Roll', 1, 'OTC', 72],
  ['Dispovan 2ml Syringe with Needle', 'First Aid & Surgical', 'HMD Healthcare', 'Sterile Single-Use Syringe', 10, 8, 'Piece', 1, 'OTC', 250],
  ['Dispovan 5ml Syringe with Needle', 'First Aid & Surgical', 'HMD Healthcare', 'Sterile Single-Use Syringe', 12, 10, 'Piece', 1, 'OTC', 220],
  ['Nitrile Examination Gloves (Pair)', 'First Aid & Surgical', 'Romsons', 'Powder-Free Medical Gloves', 25, 20, 'Pair', 1, 'OTC', 150],
  ['N95 Protective Face Mask', 'First Aid & Surgical', '3M / Venus', '5-Layer Particulate Respirator', 90, 75, 'Piece', 1, 'OTC', 110],
  ['Dr. Morepen Digital Thermometer', 'First Aid & Surgical', 'Dr. Morepen', 'Clinical Digital Fever Thermometer', 225, 195, 'Unit', 1, 'OTC', 24],
  ['Dr. Trust Pulse Oximeter', 'First Aid & Surgical', 'Dr. Trust', 'Fingertip SpO2 & Pulse Monitor', 1499, 1199, 'Unit', 1, 'OTC', 14],
  ['Omron HEM-7120 BP Monitor', 'First Aid & Surgical', 'Omron Healthcare', 'Automatic Digital Blood Pressure Monitor', 2390, 2099, 'Unit', 1, 'OTC', 10],
  ['Accu-Chek Active Glucometer Kit', 'First Aid & Surgical', 'Roche Diabetes', 'Blood Glucose Meter + 10 Strips', 1150, 999, 'Kit', 1, 'OTC', 12],
  ['Dr. Morepen Steam Vaporizer', 'First Aid & Surgical', 'Dr. Morepen', 'Facial & Cold Steam Inhaler', 399, 349, 'Unit', 1, 'OTC', 18],
  ['Rubber Hot Water Bag Deluxe', 'First Aid & Surgical', 'Tynor / Romsons', 'Pain Relief Hot Water Bottle', 280, 245, 'Unit', 1, 'OTC', 22],
  ['Tynor Knee Cap (Pair)', 'First Aid & Surgical', 'Tynor Orthotics', 'Elastic Compression Knee Support', 420, 375, 'Pair', 1, 'OTC', 15],
  ['Gauze Swab Sterile 10x10cm (10s)', 'First Aid & Surgical', 'Romsons', 'Sterile Dressing Pad', 65, 58, 'Pack', 10, 'OTC', 55],
  ['Nebulizer Adult Mask Kit', 'First Aid & Surgical', 'Romsons', 'Nebulizer Cup + Tubing + Mask', 165, 145, 'Kit', 1, 'OTC', 26],

  // 12. Ayurvedic & Herbal
  ['Dabur Chyawanprash 500g', 'Ayurvedic & Herbal', 'Dabur India', 'Amla + Ashwagandha + Giloy', 240, 218, 'Jar', 1, 'OTC', 36],
  ['Himalaya Liv.52 DS Tablet (60s)', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Himsra + Kasani Liver Tonic', 195, 178, 'Bottle', 60, 'OTC', 58],
  ['Himalaya Liv.52 Syrup 200ml', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Herbal Liver Support', 160, 145, 'Bottle', 1, 'OTC', 44],
  ['Dabur Pudin Hara Pearls (10s)', 'Ayurvedic & Herbal', 'Dabur India', 'Mentha Piperita Oil', 30, 28, 'Strip', 10, 'OTC', 130],
  ['Dabur Honitus Cough Syrup 100ml', 'Ayurvedic & Herbal', 'Dabur India', 'Honey + Tulsi + Mulethi + Banaphsa', 115, 104, 'Bottle', 1, 'OTC', 62],
  ['Himalaya Koflet Syrup 100ml', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Honey + Yashtimadhu', 110, 99, 'Bottle', 1, 'OTC', 48],
  ['Himalaya Ashwagandha Tablet (60s)', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Withania Somnifera 250mg', 220, 198, 'Bottle', 60, 'OTC', 32],
  ['Himalaya Septilin Tablet (60s)', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Guggulu + Guduchi Immunity Booster', 180, 162, 'Bottle', 60, 'OTC', 40],
  ['Himalaya Cystone Tablet (60s)', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Shilapuspha + Pasanabheda', 175, 158, 'Bottle', 60, 'OTC', 46],
  ['Himalaya Gasex Tablet (100s)', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Prativisha + Cowrie Bhasma', 165, 148, 'Bottle', 100, 'OTC', 38],
  ['Baidyanath Triphala Churna 100g', 'Ayurvedic & Herbal', 'Baidyanath', 'Amla + Haritaki + Bibhitaki', 85, 76, 'Jar', 1, 'OTC', 42],
  ['Zandu Pancharishta 450ml', 'Ayurvedic & Herbal', 'Emami Ltd', '35 Ayurvedic Digestive Herbs', 175, 158, 'Bottle', 1, 'OTC', 34],
  ['Dabur Lal Tail 100ml', 'Ayurvedic & Herbal', 'Dabur India', 'Ayurvedic Baby Massage Oil', 135, 122, 'Bottle', 1, 'OTC', 30],
  ['KayaKalp / Neem Guard Capsule (60s)', 'Ayurvedic & Herbal', 'Himalaya Wellness', 'Neem Leaf Extract', 210, 189, 'Bottle', 60, 'OTC', 26],
  ['Isabgol Psyllium Husk 100g', 'Ayurvedic & Herbal', 'Sidhpur Sat-Isabgol', 'Natural Dietary Fiber', 145, 132, 'Box', 1, 'OTC', 45],

  // Extra Everyday Essentials & Out-of-Stock / Low-Stock Showcase Items
  ['Hajmola Regular Bottle (120s)', 'Antacids & Gastro', 'Dabur India', 'Digestive Herbal Tablets', 65, 60, 'Bottle', 120, 'OTC', 75],
  ['Strepsils Honey & Lemon (8s)', 'Allergy & Cold', 'Reckitt Benckiser', 'Amylmetacresol + Dichlorobenzyl Alcohol', 50, 46, 'Strip', 8, 'OTC', 120],
  ['Vicks Vaporub 50ml', 'Allergy & Cold', 'Procter & Gamble', 'Menthol + Camphor + Eucalyptus Oil', 170, 155, 'Jar', 1, 'OTC', 54],
  ['Halls Mentho-Lyptus (10s)', 'Allergy & Cold', 'Mondelez', 'Menthol Throat Lozenges', 25, 23, 'Pack', 10, 'OTC', 140],
  ['Mederma Skin Care Gel 10g', 'Dermatology', 'Win-Medicare', 'Cepalin + Allantoin Scar Gel', 525, 475, 'Tube', 1, 'OTC', 4],
  ['Dolo 500mg Tablet', 'Analgesics', 'Micro Labs Ltd', 'Paracetamol IP 500mg', 18, 16, 'Strip', 15, 'OTC', 130],
  ['Paracetamol 500mg Generic Strip', 'Analgesics', 'Cipla', 'Paracetamol IP 500mg', 12, 10, 'Strip', 10, 'OTC', 180],
  ['Azithromycin 250mg Tablet', 'Antibiotics', 'Alembic Pharmaceuticals', 'Azithromycin 250mg', 78, 70, 'Strip', 6, 'H', 62],
  ['Pantoprazole 40mg Generic', 'Antacids & Gastro', 'Cipla', 'Pantoprazole 40mg', 45, 38, 'Strip', 10, 'H', 95],
  ['Cetirizine 10mg Generic', 'Allergy & Cold', 'Cipla', 'Cetirizine 10mg', 14, 12, 'Strip', 10, 'OTC', 160],
  ['Metformin 500mg Generic', 'Diabetes Care', 'USV Pvt Ltd', 'Metformin 500mg', 22, 19, 'Strip', 10, 'H', 110],
  ['Atorvastatin 10mg Generic', 'Cardiology', 'Cipla', 'Atorvastatin 10mg', 48, 42, 'Strip', 10, 'H', 85],
  ['Telmisartan 40mg Generic', 'Cardiology', 'Mankind Pharma', 'Telmisartan 40mg', 42, 36, 'Strip', 10, 'H', 90],
  ['Vitamin D3 60000 IU Softgel', 'Vitamins & Supplements', 'Sun Pharma', 'Cholecalciferol 60K', 135, 118, 'Strip', 4, 'OTC', 5],
  ['B-Complex + Vitamin C Syrup 200ml', 'Vitamins & Supplements', 'Pfizer Ltd', 'Vitamin B-Complex + C', 125, 112, 'Bottle', 1, 'OTC', 0],
  ['Remdesivir / Speciality Vial (On Order)', 'Antibiotics', 'Cipla', 'Hospital Speciality Injection', 1850, 1690, 'Vial', 1, 'H1', 0],
];

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  let supplier = await Supplier.findOne();
  if (!supplier) {
    supplier = await Supplier.create({
      name: 'MedPlus National Pharma Distributors',
      contactPerson: 'Rajesh Sharma',
      phone: '9820112200',
      email: 'dispatch@medplusdist.in',
      address: 'Pharma Hub, Lucknow, UP',
      gstin: '09AABCM4521K1Z8',
      isActive: true,
    });
  }

  let inserted = 0;
  let skipped = 0;
  const racks = ['A-01', 'A-02', 'B-01', 'B-02', 'C-01', 'D-01', 'E-01', 'F-01', 'G-01'];

  for (let i = 0; i < CATALOG.length; i++) {
    const [name, category, manufacturer, genericSalt, mrp, price, packType, unitsPerPack, scheduleType, quantity] = CATALOG[i];

    const existing = await Medicine.findOne({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (existing) {
      skipped++;
      continue;
    }

    const monthsAhead = 14 + (i % 18);
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + monthsAhead);

    const batchNumber = `MED${String(2600 + i)}`;
    const purchasePrice = Number((price * 0.72).toFixed(2));
    const gstRate = category === 'Personal & Baby Care' || category === 'First Aid & Surgical' ? 18 : 12;

    const med = await Medicine.create({
      name,
      category,
      itemType: 'medicine',
      manufacturer,
      genericSalt,
      mrp,
      price,
      purchasePrice,
      gstRate,
      packType,
      unitsPerPack,
      scheduleType,
      quantity,
      reorderLevel: 10,
      rackLocation: racks[i % racks.length],
      batchNumber: quantity > 0 ? batchNumber : '',
      expiryDate,
      supplier: supplier._id,
      description: `${name} (${genericSalt}) by ${manufacturer}. Genuine quality ${packType.toLowerCase()} pack.`,
    });

    if (quantity > 0) {
      await MedicineBatch.create({
        medicineId: med._id,
        batchNumber,
        expiryDate,
        supplierId: supplier._id,
        purchaseUnit: packType,
        packsPerPurchaseUnit: 1,
        unitsPerPack,
        initialQuantityPacks: quantity,
        quantityPacks: quantity,
        purchasePrice,
        sellingPrice: price,
        mrp,
        gstRate,
        status: 'active',
      });
    }

    inserted++;
  }

  const totalCount = await Medicine.countDocuments({ itemType: { $ne: 'service' } });
  console.log(`Catalog seed complete: inserted=${inserted}, skipped=${skipped}, totalMedicines=${totalCount}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
