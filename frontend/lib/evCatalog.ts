/**
 * Verified 4-Wheeler Electric Vehicles officially sold in India.
 * Battery capacities (kWh) and DC fast-charging peaks compiled from
 * official Indian OEM specification sheets & verified technical launches.
 */

export interface EvVariantSpec {
  id: string;
  label: string;
  batteryKwh: number;
  maxDcKw: number;
}

export interface EvModelSpec {
  id: string;
  brand: string;
  model: string;
  variants: EvVariantSpec[];
}

export const INDIA_EV_CATALOG: EvModelSpec[] = [
  // Tata.ev
  {
    id: "tata-tiago-ev",
    brand: "Tata.ev",
    model: "Tiago.ev",
    variants: [
      { id: "tiago-mr-19", label: "Medium Range (XE / XT) — 19.2 kWh", batteryKwh: 19.2, maxDcKw: 20 },
      { id: "tiago-lr-24", label: "Long Range (XT / XZ+ Tech Lux) — 24 kWh", batteryKwh: 24.0, maxDcKw: 25 },
    ],
  },
  {
    id: "tata-tigor-ev",
    brand: "Tata.ev",
    model: "Tigor.ev",
    variants: [
      { id: "tigor-26", label: "XE / XT / XZ+ Lux — 26 kWh", batteryKwh: 26.0, maxDcKw: 25 },
    ],
  },
  {
    id: "tata-punch-ev",
    brand: "Tata.ev",
    model: "Punch.ev",
    variants: [
      { id: "punch-25", label: "Medium Range (Smart / Adventure) — 25 kWh", batteryKwh: 25.0, maxDcKw: 30 },
      { id: "punch-30", label: "Standard Range Updated — 30 kWh", batteryKwh: 30.0, maxDcKw: 50 },
      { id: "punch-35", label: "Long Range (Adventure / Empowered+) — 35 kWh", batteryKwh: 35.0, maxDcKw: 50 },
      { id: "punch-40", label: "Long Range Updated — 40 kWh", batteryKwh: 40.0, maxDcKw: 50 },
    ],
  },
  {
    id: "tata-nexon-ev",
    brand: "Tata.ev",
    model: "Nexon.ev",
    variants: [
      { id: "nexon-30", label: "Medium Range (Creative+ / Fearless) — 30 kWh", batteryKwh: 30.0, maxDcKw: 30 },
      { id: "nexon-40", label: "Long Range (Fearless+ / Empowered+) — 40.2 kWh", batteryKwh: 40.2, maxDcKw: 50 },
      { id: "nexon-45", label: "45 kWh (Creative / Empowered+ / Red Dark)", batteryKwh: 45.0, maxDcKw: 60 },
    ],
  },
  {
    id: "tata-curvv-ev",
    brand: "Tata.ev",
    model: "Curvv.ev",
    variants: [
      { id: "curvv-45", label: "45 (Creative / Accomplished) — 45 kWh", batteryKwh: 45.0, maxDcKw: 60 },
      { id: "curvv-55", label: "55 (Accomplished+ / Empowered+ A) — 55 kWh", batteryKwh: 55.0, maxDcKw: 70 },
    ],
  },
  {
    id: "tata-harrier-ev",
    brand: "Tata.ev",
    model: "Harrier.ev",
    variants: [
      { id: "harrier-65", label: "Adventure / Fearless RWD — 65 kWh", batteryKwh: 65.0, maxDcKw: 100 },
      { id: "harrier-75", label: "Empowered RWD / QWD AWD — 75 kWh", batteryKwh: 75.0, maxDcKw: 120 },
    ],
  },

  // MG Motor India
  {
    id: "mg-comet",
    brand: "MG",
    model: "Comet EV",
    variants: [
      { id: "comet-17", label: "Executive / Excite / Exclusive (FC) — 17.3 kWh", batteryKwh: 17.3, maxDcKw: 7.4 },
    ],
  },
  {
    id: "mg-windsor",
    brand: "MG",
    model: "Windsor EV",
    variants: [
      { id: "windsor-38", label: "Excite / Exclusive / Essence — 38 kWh", batteryKwh: 38.0, maxDcKw: 45 },
      { id: "windsor-53", label: "Pro / Exclusive Pro / Essence Pro — 52.9 kWh", batteryKwh: 52.9, maxDcKw: 60 },
    ],
  },
  {
    id: "mg-zs-ev",
    brand: "MG",
    model: "ZS EV",
    variants: [
      { id: "zs-50", label: "Executive / Excite Pro / Exclusive Plus — 50.3 kWh", batteryKwh: 50.3, maxDcKw: 50 },
    ],
  },
  {
    id: "mg-cyberster",
    brand: "MG",
    model: "Cyberster",
    variants: [
      { id: "cyberster-77", label: "GT Dual Motor AWD — 77 kWh", batteryKwh: 77.0, maxDcKw: 144 },
    ],
  },
  {
    id: "mg-m9",
    brand: "MG",
    model: "M9 EV",
    variants: [
      { id: "m9-90", label: "Presidential Limousine — 90 kWh", batteryKwh: 90.0, maxDcKw: 130 },
    ],
  },

  // Mahindra Electric
  {
    id: "mahindra-xuv400",
    brand: "Mahindra",
    model: "XUV400 EV",
    variants: [
      { id: "xuv400-34", label: "EC Pro — 34.5 kWh", batteryKwh: 34.5, maxDcKw: 50 },
      { id: "xuv400-39", label: "EL Pro — 39.4 kWh", batteryKwh: 39.4, maxDcKw: 50 },
    ],
  },
  {
    id: "mahindra-be6",
    brand: "Mahindra",
    model: "BE 6",
    variants: [
      { id: "be6-59", label: "Pack One / Pack Two / Pack Three Select — 59 kWh", batteryKwh: 59.0, maxDcKw: 140 },
      { id: "be6-79", label: "Pack Three — 79 kWh", batteryKwh: 79.0, maxDcKw: 175 },
    ],
  },
  {
    id: "mahindra-xev9e",
    brand: "Mahindra",
    model: "XEV 9e",
    variants: [
      { id: "xev9e-59", label: "Pack One / Pack Two — 59 kWh", batteryKwh: 59.0, maxDcKw: 140 },
      { id: "xev9e-79", label: "Pack Three — 79 kWh", batteryKwh: 79.0, maxDcKw: 175 },
    ],
  },

  // Hyundai India
  {
    id: "hyundai-creta-ev",
    brand: "Hyundai",
    model: "Creta Electric",
    variants: [
      { id: "creta-42", label: "Executive / Smart / Premium — 42 kWh", batteryKwh: 42.0, maxDcKw: 50 },
      { id: "creta-51", label: "Smart (O) / Excellence Long Range — 51.4 kWh", batteryKwh: 51.4, maxDcKw: 50 },
    ],
  },
  {
    id: "hyundai-ioniq5",
    brand: "Hyundai",
    model: "Ioniq 5",
    variants: [
      { id: "ioniq5-72", label: "RWD (Standard Batch) — 72.6 kWh", batteryKwh: 72.6, maxDcKw: 220 },
      { id: "ioniq5-84", label: "RWD Long Range Updated — 84 kWh", batteryKwh: 84.0, maxDcKw: 240 },
    ],
  },

  // Kia India
  {
    id: "kia-carens-clavis-ev",
    brand: "Kia",
    model: "Carens Clavis EV",
    variants: [
      { id: "clavis-42", label: "Standard Range (HTK+ / HTX) — 42 kWh", batteryKwh: 42.0, maxDcKw: 100 },
      { id: "clavis-51", label: "Long Range (HTX ER / HTX+ ER) — 51.4 kWh", batteryKwh: 51.4, maxDcKw: 100 },
    ],
  },
  {
    id: "kia-ev6",
    brand: "Kia",
    model: "EV6",
    variants: [
      { id: "ev6-77", label: "GT-Line RWD / AWD — 77.4 kWh", batteryKwh: 77.4, maxDcKw: 240 },
      { id: "ev6-84", label: "Facelift GT-Line AWD — 84 kWh", batteryKwh: 84.0, maxDcKw: 258 },
    ],
  },
  {
    id: "kia-ev9",
    brand: "Kia",
    model: "EV9",
    variants: [
      { id: "ev9-100", label: "GT-Line AWD (6-Seater) — 99.8 kWh", batteryKwh: 99.8, maxDcKw: 240 },
    ],
  },

  // BYD India
  {
    id: "byd-atto3",
    brand: "BYD",
    model: "Atto 3",
    variants: [
      { id: "atto3-50", label: "Dynamic — 49.9 kWh", batteryKwh: 49.9, maxDcKw: 70 },
      { id: "atto3-60", label: "Premium / Superior — 60.5 kWh", batteryKwh: 60.5, maxDcKw: 88 },
    ],
  },
  {
    id: "byd-emax7",
    brand: "BYD",
    model: "eMAX 7",
    variants: [
      { id: "emax7-55", label: "Premium (6/7-Seater) — 55.4 kWh", batteryKwh: 55.4, maxDcKw: 89 },
      { id: "emax7-72", label: "Superior (6/7-Seater) — 71.8 kWh", batteryKwh: 71.8, maxDcKw: 115 },
    ],
  },
  {
    id: "byd-seal",
    brand: "BYD",
    model: "Seal",
    variants: [
      { id: "seal-61", label: "Dynamic RWD — 61.4 kWh", batteryKwh: 61.4, maxDcKw: 110 },
      { id: "seal-83", label: "Premium RWD / Performance AWD — 82.6 kWh", batteryKwh: 82.6, maxDcKw: 150 },
    ],
  },

  // Maruti Suzuki & Citroen & VinFast
  {
    id: "maruti-evitara",
    brand: "Maruti Suzuki",
    model: "e Vitara",
    variants: [
      { id: "evitara-49", label: "Delta — 49 kWh", batteryKwh: 49.0, maxDcKw: 70 },
      { id: "evitara-61", label: "Zeta / Alpha — 61 kWh", batteryKwh: 61.0, maxDcKw: 90 },
    ],
  },
  {
    id: "citroen-ec3",
    brand: "Citroen",
    model: "eC3",
    variants: [
      { id: "ec3-29", label: "Live / Feel / Shine — 29.2 kWh", batteryKwh: 29.2, maxDcKw: 30 },
    ],
  },
  {
    id: "vinfast-vf6",
    brand: "VinFast",
    model: "VF 6",
    variants: [
      { id: "vf6-60", label: "Earth / Wind — 59.6 kWh", batteryKwh: 59.6, maxDcKw: 90 },
    ],
  },
  {
    id: "vinfast-vf7",
    brand: "VinFast",
    model: "VF 7",
    variants: [
      { id: "vf7-60", label: "Earth — 59.6 kWh", batteryKwh: 59.6, maxDcKw: 100 },
      { id: "vf7-71", label: "Wind / Sky AWD — 70.8 kWh", batteryKwh: 70.8, maxDcKw: 130 },
    ],
  },

  // BMW India
  {
    id: "bmw-ix1",
    brand: "BMW",
    model: "iX1",
    variants: [
      { id: "ix1-lwb-66", label: "LWB eDrive20L M Sport — 66.4 kWh", batteryKwh: 66.4, maxDcKw: 130 },
      { id: "ix1-xdrive30", label: "xDrive30 M Sport AWD — 66.4 kWh", batteryKwh: 66.4, maxDcKw: 130 },
    ],
  },
  {
    id: "bmw-i4",
    brand: "BMW",
    model: "i4",
    variants: [
      { id: "i4-edrive40", label: "eDrive35 / eDrive40 (Gross 83.9 kWh)", batteryKwh: 83.9, maxDcKw: 205 },
    ],
  },
  {
    id: "bmw-i5",
    brand: "BMW",
    model: "i5",
    variants: [
      { id: "i5-35l", label: "eDrive35L LWB — 81.6 kWh", batteryKwh: 81.6, maxDcKw: 205 },
      { id: "i5-m60", label: "M60 xDrive AWD — 83.9 kWh", batteryKwh: 83.9, maxDcKw: 205 },
    ],
  },
  {
    id: "bmw-ix",
    brand: "BMW",
    model: "iX",
    variants: [
      { id: "ix-40", label: "xDrive40 — 76.6 kWh", batteryKwh: 76.6, maxDcKw: 150 },
      { id: "ix-50", label: "xDrive50 — 105.2 kWh", batteryKwh: 105.2, maxDcKw: 195 },
    ],
  },
  {
    id: "bmw-i7",
    brand: "BMW",
    model: "i7",
    variants: [
      { id: "i7-50", label: "eDrive50 / M70 xDrive (Usable) — 101.7 kWh", batteryKwh: 101.7, maxDcKw: 195 },
    ],
  },

  // Mercedes-Benz India
  {
    id: "mb-eqa",
    brand: "Mercedes-Benz",
    model: "EQA",
    variants: [
      { id: "eqa-250", label: "EQA 250+ — 70.5 kWh", batteryKwh: 70.5, maxDcKw: 100 },
    ],
  },
  {
    id: "mb-eqb",
    brand: "Mercedes-Benz",
    model: "EQB",
    variants: [
      { id: "eqb-250", label: "EQB 250+ / 350 4MATIC — 70.5 kWh", batteryKwh: 70.5, maxDcKw: 100 },
    ],
  },
  {
    id: "mb-eqe-suv",
    brand: "Mercedes-Benz",
    model: "EQE SUV",
    variants: [
      { id: "eqe-500", label: "EQE 500 4MATIC — 90.6 kWh", batteryKwh: 90.6, maxDcKw: 170 },
    ],
  },
  {
    id: "mb-eqs-sedan",
    brand: "Mercedes-Benz",
    model: "EQS Sedan",
    variants: [
      { id: "eqs-580", label: "EQS 580 4MATIC — 107.8 kWh", batteryKwh: 107.8, maxDcKw: 200 },
    ],
  },
  {
    id: "mb-eqs-suv",
    brand: "Mercedes-Benz",
    model: "EQS SUV",
    variants: [
      { id: "eqs-suv-122", label: "EQS 450 / 580 / Maybach 680 — 122 kWh", batteryKwh: 122.0, maxDcKw: 200 },
    ],
  },
  {
    id: "mb-g580",
    brand: "Mercedes-Benz",
    model: "G 580 EQ",
    variants: [
      { id: "g580-116", label: "G 580 with EQ Technology — 116 kWh", batteryKwh: 116.0, maxDcKw: 200 },
    ],
  },

  // Volvo, Audi, Porsche, MINI, Tesla
  {
    id: "volvo-ex30",
    brand: "Volvo",
    model: "EX30",
    variants: [
      { id: "ex30-69", label: "Ultra Single Motor ER — 69 kWh", batteryKwh: 69.0, maxDcKw: 153 },
    ],
  },
  {
    id: "volvo-ex40",
    brand: "Volvo",
    model: "EX40 (XC40 Recharge)",
    variants: [
      { id: "ex40-69", label: "Plus Single Motor — 69 kWh", batteryKwh: 69.0, maxDcKw: 135 },
      { id: "ex40-78", label: "Twin Motor AWD — 78 kWh", batteryKwh: 78.0, maxDcKw: 150 },
    ],
  },
  {
    id: "volvo-ec40",
    brand: "Volvo",
    model: "EC40 (C40 Recharge)",
    variants: [
      { id: "ec40-78", label: "Twin Motor AWD — 78 kWh", batteryKwh: 78.0, maxDcKw: 150 },
    ],
  },
  {
    id: "audi-q8-etron",
    brand: "Audi",
    model: "Q8 e-tron",
    variants: [
      { id: "q8-50", label: "Q8 50 e-tron — 95 kWh", batteryKwh: 95.0, maxDcKw: 150 },
      { id: "q8-55", label: "Q8 55 e-tron / Sportback — 114 kWh", batteryKwh: 114.0, maxDcKw: 170 },
    ],
  },
  {
    id: "porsche-macan-ev",
    brand: "Porsche",
    model: "Macan Electric",
    variants: [
      { id: "macan-100", label: "Standard / 4 / Turbo — 100 kWh", batteryKwh: 100.0, maxDcKw: 270 },
    ],
  },
  {
    id: "porsche-taycan",
    brand: "Porsche",
    model: "Taycan",
    variants: [
      { id: "taycan-79", label: "Performance Battery — 79.2 kWh", batteryKwh: 79.2, maxDcKw: 225 },
      { id: "taycan-93", label: "Performance Battery Plus — 93.4 kWh", batteryKwh: 93.4, maxDcKw: 270 },
    ],
  },
  {
    id: "mini-countryman-ev",
    brand: "MINI",
    model: "Countryman Electric",
    variants: [
      { id: "mini-66", label: "E / SE All4 — 66.4 kWh", batteryKwh: 66.4, maxDcKw: 130 },
    ],
  },
  {
    id: "tesla-model-y",
    brand: "Tesla",
    model: "Model Y",
    variants: [
      { id: "modely-60", label: "RWD — 60 kWh", batteryKwh: 60.0, maxDcKw: 175 },
    ],
  },
];
