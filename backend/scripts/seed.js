const dotenv = require('dotenv');
const path = require('path');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Supplier = require('../models/Supplier');
const Medicine = require('../models/Medicine');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const Customer = require('../models/Customer');
const Settings = require('../models/Settings');
const Counter = require('../models/Counter');
const StockAdjustment = require('../models/StockAdjustment');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const daysAgoAt = (daysAgo, hour = 11, minute = 15) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d;
};

const STAFF_PROFILES = [
  { name: 'Priya Sharma', email: 'priya.sharma@medcareplus.in' },
  { name: 'Rohan Deshmukh', email: 'rohan.deshmukh@medcareplus.in' },
  { name: 'Neha Kulkarni', email: 'neha.kulkarni@medcareplus.in' },
  { name: 'Amit Verma', email: 'amit.verma@medcareplus.in' },
  { name: 'Sneha Nair', email: 'sneha.nair@medcareplus.in' },
  { name: 'Vikram Joshi', email: 'vikram.joshi@medcareplus.in' },
];

const SUPPLIER_PROFILES = [
  {
    supplierName: 'MedLife Pharma Distributors',
    phone: '9820145101',
    email: 'orders@medlifepharma.in',
    address: 'Plot 14, MIDC Pharma Park, Andheri East',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400093',
    gstNumber: '27AAACM4120K1Z5',
    contactPerson: 'Sandeep Kulkarni',
    bankDetails: { accountNumber: '50200018472101', bankName: 'HDFC Bank', ifscCode: 'HDFC0000142' },
  },
  {
    supplierName: 'Apollo Healthcare Agencies',
    phone: '9820145102',
    email: 'supply@apolloagencies.in',
    address: '22 Residency Road, Ashok Nagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560025',
    gstNumber: '29AABCA7821M1Z2',
    contactPerson: 'Karthik Rao',
    bankDetails: { accountNumber: '50200018472102', bankName: 'ICICI Bank', ifscCode: 'ICIC0000053' },
  },
  {
    supplierName: 'Sahyadri Medical Wholesale',
    phone: '9820145103',
    email: 'dispatch@sahyadrimed.in',
    address: '108 Sadashiv Peth, Tilak Road',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411030',
    gstNumber: '27AABCS9042R1Z9',
    contactPerson: 'Prakash Joshi',
    bankDetails: { accountNumber: '50200018472103', bankName: 'Axis Bank', ifscCode: 'UTIB0000108' },
  },
  {
    supplierName: 'Wellness Care Logistics',
    phone: '9820145104',
    email: 'billing@wellnesscare.in',
    address: '45 Ring Road, Lajpat Nagar',
    city: 'New Delhi',
    state: 'Delhi',
    pincode: '110024',
    gstNumber: '07AAACW3319P1Z4',
    contactPerson: 'Rakesh Malhotra',
    bankDetails: { accountNumber: '50200018472104', bankName: 'SBI', ifscCode: 'SBIN0001124' },
  },
  {
    supplierName: 'PrimeCure Pharma Supply',
    phone: '9820145105',
    email: 'sales@primecure.in',
    address: '19 Ashram Road, Navrangpura',
    city: 'Ahmedabad',
    state: 'Gujarat',
    pincode: '380009',
    gstNumber: '24AAACP5501D1Z8',
    contactPerson: 'Hitesh Patel',
    bankDetails: { accountNumber: '50200018472105', bankName: 'Kotak Bank', ifscCode: 'KKBK0000812' },
  },
  {
    supplierName: 'Deccan Lifecare Distributors',
    phone: '9820145106',
    email: 'accounts@deccanlifecare.in',
    address: '72 Banjara Hills, Road No 12',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500034',
    gstNumber: '36AABCD6210H1Z1',
    contactPerson: 'Venkat Reddy',
    bankDetails: { accountNumber: '50200018472106', bankName: 'HDFC Bank', ifscCode: 'HDFC0000340' },
  },
  {
    supplierName: 'Apex MedTech Agencies',
    phone: '9820145107',
    email: 'desk@apexmedtech.in',
    address: '12 Anna Salai, Teynampet',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600018',
    gstNumber: '33AAACA8129L1Z3',
    contactPerson: 'Suresh Iyer',
    bankDetails: { accountNumber: '50200018472107', bankName: 'Axis Bank', ifscCode: 'UTIB0000219' },
  },
  {
    supplierName: 'NovaHealth Pharma Depot',
    phone: '9820145108',
    email: 'care@novahealthdepot.in',
    address: '89 Park Street, Mullick Bazar',
    city: 'Kolkata',
    state: 'West Bengal',
    pincode: '700017',
    gstNumber: '19AAACN4490E1Z6',
    contactPerson: 'Subhash Bose',
    bankDetails: { accountNumber: '50200018472108', bankName: 'ICICI Bank', ifscCode: 'ICIC0000198' },
  },
];

const MEDICINE_CATALOG = [
  {
    name: 'Dolo 650mg Tablet',
    genericSalt: 'Paracetamol IP 650mg',
    category: 'Analgesics',
    manufacturer: 'Micro Labs Ltd',
    hsnCode: '30049099',
    rackLocation: 'A-01',
    scheduleType: 'OTC',
    batchNumber: 'DL650-26A',
    purchasePrice: 22.5,
    price: 34.0,
    mrp: 35.0,
    quantity: 140,
    reorderLevel: 25,
    gstRate: 12,
    expiryDays: 290,
    barcode: '8901148200101',
    description: 'Antipyretic and analgesic tablets (strip of 15).',
  },
  {
    name: 'Augmentin 625 Duo',
    genericSalt: 'Amoxycillin 500mg + Clavulanic Acid 125mg',
    category: 'Antibiotics',
    manufacturer: 'GSK Pharmaceuticals',
    hsnCode: '30041030',
    rackLocation: 'B-04',
    scheduleType: 'H',
    batchNumber: 'AUG625-11B',
    purchasePrice: 145.0,
    price: 205.0,
    mrp: 223.0,
    quantity: 64,
    reorderLevel: 15,
    gstRate: 12,
    expiryDays: 210,
    barcode: '8901148200102',
    description: 'Broad-spectrum beta-lactam antibiotic (strip of 10).',
  },
  {
    name: 'Pan-D Capsule',
    genericSalt: 'Pantoprazole 40mg + Domperidone 30mg SR',
    category: 'Antacids & Gastro',
    manufacturer: 'Alkem Laboratories',
    hsnCode: '30049039',
    rackLocation: 'C-02',
    scheduleType: 'H',
    batchNumber: 'PAND-26C',
    purchasePrice: 132.0,
    price: 195.0,
    mrp: 210.0,
    quantity: 88,
    reorderLevel: 20,
    gstRate: 12,
    expiryDays: 22,
    barcode: '8901148200103',
    description: 'Sustained-release PPI + prokinetic capsule (strip of 15).',
  },
  {
    name: 'Shelcal 500mg Tablet',
    genericSalt: 'Elemental Calcium 500mg + Vitamin D3 250 IU',
    category: 'Vitamins & Supplements',
    manufacturer: 'Torrent Pharma',
    hsnCode: '30045090',
    rackLocation: 'D-01',
    scheduleType: 'OTC',
    batchNumber: 'SHL500-09D',
    purchasePrice: 84.0,
    price: 128.0,
    mrp: 135.0,
    quantity: 95,
    reorderLevel: 20,
    gstRate: 18,
    expiryDays: 360,
    barcode: '8901148200104',
    description: 'Calcium and Vitamin D3 supplement (strip of 15).',
  },
  {
    name: 'Azithral 500mg Tablet',
    genericSalt: 'Azithromycin IP 500mg',
    category: 'Antibiotics',
    manufacturer: 'Alembic Pharmaceuticals',
    hsnCode: '30042034',
    rackLocation: 'B-07',
    scheduleType: 'H1',
    batchNumber: 'AZT500-18E',
    purchasePrice: 78.0,
    price: 118.0,
    mrp: 124.0,
    quantity: 12,
    reorderLevel: 15,
    gstRate: 12,
    expiryDays: 185,
    barcode: '8901148200105',
    description: 'Macrolide antibiotic (strip of 5).',
  },
  {
    name: 'Allegra 120mg Tablet',
    genericSalt: 'Fexofenadine Hydrochloride 120mg',
    category: 'Allergy & Cold',
    manufacturer: 'Sanofi India',
    hsnCode: '30049099',
    rackLocation: 'E-03',
    scheduleType: 'H',
    batchNumber: 'ALG120-04F',
    purchasePrice: 142.0,
    price: 210.0,
    mrp: 224.0,
    quantity: 54,
    reorderLevel: 15,
    gstRate: 12,
    expiryDays: 310,
    barcode: '8901148200106',
    description: 'Non-drowsy antihistamine for allergic rhinitis (strip of 10).',
  },
  {
    name: 'Glycomet-GP 1 Tablet',
    genericSalt: 'Glimepiride 1mg + Metformin 500mg SR',
    category: 'Diabetes Care',
    manufacturer: 'USV Pvt Ltd',
    hsnCode: '30049099',
    rackLocation: 'F-02',
    scheduleType: 'H',
    batchNumber: 'GLY1-21G',
    purchasePrice: 92.0,
    price: 138.0,
    mrp: 145.0,
    quantity: 76,
    reorderLevel: 20,
    gstRate: 5,
    expiryDays: 270,
    barcode: '8901148200107',
    description: 'Oral anti-diabetic combination (strip of 15).',
  },
  {
    name: 'Telma 40mg Tablet',
    genericSalt: 'Telmisartan IP 40mg',
    category: 'Cardiology',
    manufacturer: 'Glenmark Pharma',
    hsnCode: '30049099',
    rackLocation: 'F-05',
    scheduleType: 'H',
    batchNumber: 'TLM40-15H',
    purchasePrice: 148.0,
    price: 215.0,
    mrp: 226.0,
    quantity: 70,
    reorderLevel: 15,
    gstRate: 12,
    expiryDays: 330,
    barcode: '8901148200108',
    description: 'Antihypertensive ARB tablet (strip of 15).',
  },
  {
    name: 'Limcee 500mg Chewable',
    genericSalt: 'Ascorbic Acid (Vitamin C) 500mg',
    category: 'Vitamins & Supplements',
    manufacturer: 'Abbott Healthcare',
    hsnCode: '30045090',
    rackLocation: 'D-04',
    scheduleType: 'OTC',
    batchNumber: 'LMC500-08J',
    purchasePrice: 16.0,
    price: 25.0,
    mrp: 26.5,
    quantity: 160,
    reorderLevel: 30,
    gstRate: 12,
    expiryDays: 420,
    barcode: '8901148200109',
    description: 'Orange-flavoured Vitamin C chewable tablets (strip of 15).',
  },
  {
    name: 'Betadine Ointment 20g',
    genericSalt: 'Povidone-Iodine IP 5% w/w',
    category: 'Dermatology',
    manufacturer: 'Win-Medicare',
    hsnCode: '30049087',
    rackLocation: 'G-01',
    scheduleType: 'OTC',
    batchNumber: 'BTD20-12K',
    purchasePrice: 82.0,
    price: 122.0,
    mrp: 130.0,
    quantity: 45,
    reorderLevel: 12,
    gstRate: 12,
    expiryDays: 18,
    barcode: '8901148200110',
    description: 'Antiseptic microbicidal topical ointment 20g tube.',
  },
  {
    name: 'Montair LC Tablet',
    genericSalt: 'Montelukast 10mg + Levocetirizine 5mg',
    category: 'Allergy & Cold',
    manufacturer: 'Cipla Ltd',
    hsnCode: '30049099',
    rackLocation: 'E-05',
    scheduleType: 'H',
    batchNumber: 'MNT-24L',
    purchasePrice: 140.0,
    price: 208.0,
    mrp: 218.0,
    quantity: 11,
    reorderLevel: 15,
    gstRate: 12,
    expiryDays: 245,
    barcode: '8901148200111',
    description: 'Respiratory allergy & asthma management (strip of 15).',
  },
  {
    name: 'Omez 20mg Capsule',
    genericSalt: 'Omeprazole IP 20mg',
    category: 'Antacids & Gastro',
    manufacturer: 'Dr. Reddys Labs',
    hsnCode: '30049039',
    rackLocation: 'C-05',
    scheduleType: 'OTC',
    batchNumber: 'OMZ20-19M',
    purchasePrice: 38.0,
    price: 58.0,
    mrp: 62.0,
    quantity: 110,
    reorderLevel: 20,
    gstRate: 12,
    expiryDays: 390,
    barcode: '8901148200112',
    description: 'Proton pump inhibitor for acidity & GERD (strip of 15).',
  },
  {
    name: 'Ecosprin 75mg Tablet',
    genericSalt: 'Aspirin IP 75mg Gastro-Resistant',
    category: 'Cardiology',
    manufacturer: 'USV Pvt Ltd',
    hsnCode: '30049069',
    rackLocation: 'F-08',
    scheduleType: 'OTC',
    batchNumber: 'ECO75-03N',
    purchasePrice: 4.5,
    price: 8.5,
    mrp: 9.0,
    quantity: 200,
    reorderLevel: 30,
    gstRate: 5,
    expiryDays: 450,
    barcode: '8901148200113',
    description: 'Low-dose antiplatelet cardioprotective tablet (strip of 14).',
  },
  {
    name: 'Becosules Z Capsule',
    genericSalt: 'Vitamin B-Complex + Vitamin C + Zinc',
    category: 'Vitamins & Supplements',
    manufacturer: 'Pfizer Ltd',
    hsnCode: '30045090',
    rackLocation: 'D-06',
    scheduleType: 'OTC',
    batchNumber: 'BCSZ-14P',
    purchasePrice: 36.0,
    price: 54.0,
    mrp: 58.0,
    quantity: 130,
    reorderLevel: 25,
    gstRate: 18,
    expiryDays: 340,
    barcode: '8901148200114',
    description: 'B-Complex with Zinc immunity capsule (strip of 20).',
  },
  {
    name: 'Combiflam Tablet',
    genericSalt: 'Ibuprofen 400mg + Paracetamol 325mg',
    category: 'Analgesics',
    manufacturer: 'Sanofi India',
    hsnCode: '30049099',
    rackLocation: 'A-04',
    scheduleType: 'OTC',
    batchNumber: 'CMB-22Q',
    purchasePrice: 28.0,
    price: 44.0,
    mrp: 47.0,
    quantity: 105,
    reorderLevel: 20,
    gstRate: 12,
    expiryDays: 305,
    barcode: '8901148200115',
    description: 'Dual-action pain & inflammation relief (strip of 20).',
  },
  {
    name: 'Volini Gel 30g',
    genericSalt: 'Diclofenac Diethylamine 1.16% + Menthol',
    category: 'Dermatology',
    manufacturer: 'Sun Pharma',
    hsnCode: '30049099',
    rackLocation: 'G-03',
    scheduleType: 'OTC',
    batchNumber: 'VLN30-16R',
    purchasePrice: 92.0,
    price: 135.0,
    mrp: 142.0,
    quantity: 58,
    reorderLevel: 12,
    gstRate: 18,
    expiryDays: 260,
    barcode: '8901148200116',
    description: 'Topical pain-relief gel for sprains & joint pain 30g.',
  },
];

const CUSTOMER_PROFILES = [
  { name: 'Ananya Patel', email: 'ananya.patel@gmail.com', phone: '9819201101', address: 'B-402, Sea Breeze, Bandra West, Mumbai' },
  { name: 'Rajesh Khanna', email: 'rajesh.khanna@gmail.com', phone: '9819201102', address: '18 MG Road, Shivaji Nagar, Pune' },
  { name: 'Meera Iyer', email: 'meera.iyer@yahoo.in', phone: '9819201103', address: '204 Green Park, Hauz Khas, New Delhi' },
  { name: 'Suresh Mehta', email: 'suresh.mehta@gmail.com', phone: '9819201104', address: '12 Satellite Road, Ahmedabad' },
  { name: 'Kavita Reddy', email: 'kavita.reddy@gmail.com', phone: '9819201105', address: '45 Jubilee Hills, Hyderabad' },
  { name: 'Arjun Malhotra', email: 'arjun.malhotra@outlook.com', phone: '9819201106', address: '91 Koregaon Park, Pune' },
  { name: 'Pooja Gupta', email: 'pooja.gupta@gmail.com', phone: '9819201107', address: '7B Indiranagar, Bengaluru' },
  { name: 'Deepak Choudhary', email: 'deepak.choudhary@gmail.com', phone: '9819201108', address: '301 Powai Vihar, Mumbai' },
  { name: 'Ritu Singhania', email: 'ritu.singhania@gmail.com', phone: '9819201109', address: '55 Ballygunge Circular Rd, Kolkata' },
  { name: 'Nikhil Bansal', email: 'nikhil.bansal@gmail.com', phone: '9819201110', address: '14 Sector 18, Noida' },
  { name: 'Sunita Joshi', email: 'sunita.joshi@gmail.com', phone: '9819201111', address: '62 Kothrud, Pune' },
  { name: 'Manish Tiwari', email: 'manish.tiwari@gmail.com', phone: '9819201112', address: '84 Gomti Nagar, Lucknow' },
];

const DOCTORS = [
  { name: 'Dr. A. K. Deshpande', rxPrefix: 'RX-2026-10' },
  { name: 'Dr. Meenakshi Rao', rxPrefix: 'RX-2026-20' },
  { name: 'Dr. Sandeep Kulkarni', rxPrefix: 'RX-2026-30' },
  { name: 'Dr. Farhan Siddiqui', rxPrefix: 'RX-2026-40' },
  { name: '', rxPrefix: '' },
];

const seedUsers = async () => {
  await User.deleteMany({ role: 'staff' });

  const salt = await bcrypt.genSalt(10);
  const password = await bcrypt.hash('password123', salt);
  const users = STAFF_PROFILES.map((staff) => ({
    name: staff.name,
    email: staff.email,
    password,
    role: 'staff',
    isActive: true,
  }));

  return User.insertMany(users);
};

const seedSuppliers = async () => {
  await Supplier.deleteMany({});
  return Supplier.insertMany(SUPPLIER_PROFILES);
};

const seedMedicines = async (suppliers) => {
  await Medicine.deleteMany({});
  await StockAdjustment.deleteMany({});

  const docs = MEDICINE_CATALOG.map((med, idx) => ({
    ...med,
    supplier: suppliers[idx % suppliers.length]._id,
    expiryDate: addDays(new Date(), med.expiryDays),
    isExpired: false,
  }));

  return Medicine.insertMany(docs);
};

const seedCustomers = async () => {
  await Customer.deleteMany({});
  return Customer.insertMany(CUSTOMER_PROFILES);
};

const seedPurchases = async (suppliers, medicines) => {
  await Purchase.deleteMany({});

  const purchases = [];
  for (let i = 0; i < 10; i += 1) {
    const supplier = suppliers[i % suppliers.length];
    const medA = medicines[(i * 2) % medicines.length];
    const medB = medicines[(i * 2 + 1) % medicines.length];
    const qtyA = 20 + (i % 4) * 5;
    const qtyB = 15 + (i % 3) * 5;
    const priceA = Number(medA.purchasePrice || medA.price);
    const priceB = Number(medB.purchasePrice || medB.price);

    const items = [
      {
        medicineId: medA._id,
        medicineName: medA.name,
        batchNumber: medA.batchNumber,
        quantity: qtyA,
        price: priceA,
        subtotal: Number((qtyA * priceA).toFixed(2)),
      },
      {
        medicineId: medB._id,
        medicineName: medB.name,
        batchNumber: medB.batchNumber,
        quantity: qtyB,
        price: priceB,
        subtotal: Number((qtyB * priceB).toFixed(2)),
      },
    ];

    const totalCost = Number(items.reduce((sum, it) => sum + it.subtotal, 0).toFixed(2));
    const isPending = i >= 7;

    purchases.push({
      purchaseNumber: `PO2026${String(i + 1).padStart(4, '0')}`,
      supplier: supplier._id,
      medicines: items,
      totalCost,
      status: isPending ? 'pending' : 'received',
      inventoryAdjusted: !isPending,
      notes: isPending ? 'Awaiting distributor dispatch' : 'Verified & stocked in rack',
      createdAt: daysAgoAt(18 - i * 2, 10 + (i % 6), 20),
      updatedAt: new Date(),
    });
  }

  return Purchase.insertMany(purchases);
};

const seedSales = async (staffUsers, medicines, customers) => {
  await Sale.deleteMany({});

  // 14 sales across last 10 days (including 3 today) with repeat buyers
  const dayOffsets = [0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const customerIndexPlan = [0, 1, 2, 0, 3, 4, 1, 5, 6, 7, 0, 8, 9, 2];
  const paymentMethods = ['digital', 'cash', 'card', 'digital', 'cash', 'card', 'cheque'];

  const sales = [];
  for (let i = 0; i < 14; i += 1) {
    const itemCount = (i % 3) + 1;
    const items = [];
    let subtotalSum = 0;
    let gstSum = 0;

    for (let j = 0; j < itemCount; j += 1) {
      const med = medicines[(i * 2 + j * 3) % medicines.length];
      const quantity = ((i + j) % 3) + 1;
      const price = Number(med.price);
      const lineSubtotal = Number((quantity * price).toFixed(2));
      const gstRate = Number(med.gstRate ?? 12);
      const gstAmount = Number(((lineSubtotal * gstRate) / 100).toFixed(2));

      subtotalSum += lineSubtotal;
      gstSum += gstAmount;

      items.push({
        medicineId: med._id,
        medicineName: med.name,
        quantity,
        price,
        subtotal: lineSubtotal,
        gstRate,
        gstAmount,
        hsnCode: med.hsnCode || '',
        returnedQuantity: 0,
      });
    }

    const discount = i % 5 === 0 ? 20 : 0;
    const totalAmount = Number(Math.max(0, subtotalSum + gstSum - discount).toFixed(2));
    const customer = customers[customerIndexPlan[i] % customers.length];
    const docInfo = DOCTORS[i % DOCTORS.length];
    const staff = staffUsers[i % staffUsers.length];

    sales.push({
      billNumber: `BILL${String(i + 1).padStart(6, '0')}`,
      items,
      totalAmount,
      paymentMethod: paymentMethods[i % paymentMethods.length],
      discount,
      tax: Number(gstSum.toFixed(2)),
      gstAmount: Number(gstSum.toFixed(2)),
      customerId: customer._id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      doctorName: docInfo.name,
      prescriptionNumber: docInfo.rxPrefix ? `${docInfo.rxPrefix}${i + 1}` : '',
      staffId: staff._id,
      status: 'completed',
      createdAt: daysAgoAt(dayOffsets[i], 10 + (i % 8), (i * 7) % 55),
      updatedAt: new Date(),
    });
  }

  await Counter.updateOne(
    { _id: 'billNumber' },
    { $set: { seq: sales.length } },
    { upsert: true }
  );

  return Sale.insertMany(sales);
};

const ensureRealisticSettings = async () => {
  const existing = await Settings.findOne();
  if (!existing) {
    await Settings.create({
      pharmacyName: 'MedCare Plus Pharmacy',
      address: '14 Link Road, Bandra West, Mumbai 400050',
      phone: '9820112233',
      email: 'care@medcareplus.in',
      gstin: '27AABCM4521K1Z8',
      website: 'https://medcareplus.in',
      defaultGSTRate: 12,
      currency: 'INR',
      expiryAlertDays: 30,
      defaultReorderLevel: 15,
      businessHours: { opening: '09:00', closing: '21:30' },
      smsEnabled: false,
      emailEnabled: false,
      barcodeEnabled: true,
    });
    return;
  }

  if (
    existing.pharmacyName === 'Seed Pharmacy' ||
    (existing.pharmacyName === 'My Pharmacy' && !existing.gstin)
  ) {
    existing.pharmacyName = 'MedCare Plus Pharmacy';
    existing.address = existing.address || '14 Link Road, Bandra West, Mumbai 400050';
    existing.phone = existing.phone || '9820112233';
    existing.email = existing.email || 'care@medcareplus.in';
    existing.gstin = existing.gstin || '27AABCM4521K1Z8';
    await existing.save();
  }
};

const seedAll = async () => {
  try {
    await connectDB();
    const staffUsers = await seedUsers();
    const suppliers = await seedSuppliers();
    const medicines = await seedMedicines(suppliers);
    const customers = await seedCustomers();
    const purchases = await seedPurchases(suppliers, medicines);
    const sales = await seedSales(staffUsers, medicines, customers);
    await ensureRealisticSettings();

    console.log(
      `Realistic pharmacy data seeded: ${staffUsers.length} staff, ${suppliers.length} suppliers, ${medicines.length} medicines, ${customers.length} customers, ${purchases.length} purchases, ${sales.length} sales.`
    );
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  }
};

seedAll();
