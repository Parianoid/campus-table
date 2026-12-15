export type Product = Details & {
  id: string;
  name: string;
  brand: string;
  image: string;
  pack: string;
  category: string;
  stock: number;
  price: number;
  mrp: number;
  gallery: string[];
};
type Item = [string, string, string, string, string, number, number, number];
const stock: Item[] = [
  ["tea", "Black tea", "Campus Pantry", "250 g", "Tea & coffee", 129, 145, 10],
  ["chips", "Sea salt chips", "Campus Pantry", "90 g", "Snacks", 45, 50, 18],
  ["soda", "Lemon lime soda", "Sprite", "750 ml", "Drinks", 45, 50, 11],
  ["chocolate", "Dairy Milk", "Cadbury", "12.5 g", "Treats", 10, 10, 14],
  ["cookies", "Bourbon", "Britannia", "50 g", "Snacks", 10, 12, 11],
  ["milk", "Taaza milk", "Amul", "180 ml", "Dairy", 18, 20, 8],
  ["coke", "Coca-Cola Original", "Coca-Cola", "750 ml", "Drinks", 45, 50, 12],
  ["thums", "Thums Up", "Thums Up", "750 ml", "Drinks", 45, 50, 9],
  ["banana", "Bananas", "Fresh produce", "500 g", "Fruit", 35, 40, 16],
  ["apple", "Red apples", "Fresh produce", "500 g", "Fruit", 119, 139, 7],
  [
    "noodles",
    "2-Minute Masala Noodles",
    "Maggi",
    "140 g",
    "Snacks",
    27,
    28,
    12,
  ],
  ["maggi", "2-Minute Masala Noodles", "Maggi", "70 g", "Snacks", 14, 14, 17],
  ["lassi", "Mango protein lassi", "Amul", "250 ml", "Dairy", 25, 30, 8],
  [
    "buttercookies",
    "Good Day Butter",
    "Britannia",
    "60 g",
    "Snacks",
    10,
    12,
    18,
  ],
  ["star", "5 Star", "Cadbury", "18 g", "Treats", 10, 10, 9],
  ["curd", "Masti curd", "Amul", "140 g", "Dairy", 15, 18, 9],
  [
    "bread",
    "White sandwich bread",
    "Campus Bakery",
    "400 g",
    "Bakery",
    38,
    45,
    6,
  ],
  ["butter", "Salted butter", "Campus Pantry", "100 g", "Dairy", 55, 60, 8],
  [
    "coffee",
    "Filter coffee blend",
    "Campus Pantry",
    "100 g",
    "Tea & coffee",
    110,
    135,
    16,
  ],
  ["water", "Soda water", "Kinley", "750 ml", "Drinks", 20, 20, 12],
];

// The serving basis and the package are deliberately independent. Never infer a
// missing label from a similar flavour, serving size or differently dated pack.
type Nutrition = [
  basis: string,
  kcal: number,
  carbs: number,
  sugars: number,
  fat: number,
  protein: number,
];
type Details = {
  description: string;
  ingredients: string;
  allergens: string;
  storage: string;
  nutrition?: Nutrition;
  labelNote?: string;
  labelSource?: string;
  source?: string;
  labels?: string[];
};
function pack(code: string, ...labels: string[]) {
  return { source: "https://world.openfoodfacts.org/product/" + code, labels };
}
const cocaCola = "https://www.coca-cola.com/in/en/brands/";
const fruit = "https://www.fda.gov/media/77402/download";
const dry = "Keep sealed in a cool, dry place.";
const cool = "Store away from sunlight. Serve chilled.";
const verify = "Check the pack for allergen and cross-contact information.";
const details: Record<string, Details> = {
  tea: {
    description:
      "Loose black tea for a morning brew or an evening pot of chai.",
    ingredients: "Black tea leaves",
    allergens: verify,
    storage: "Seal in an airtight jar away from spices.",
  },
  chips: {
    description: "Thin potato crisps with a light coating of sea salt.",
    ingredients: "Potatoes, sunflower oil, sea salt",
    allergens: verify,
    storage: dry,
  },
  soda: {
    description: "A lemon and lime soft drink to share over a meal.",
    ingredients:
      "Carbonated water, sugar, acidity regulators, preservative and natural flavours",
    allergens: verify,
    storage: cool,
    source: cocaCola + "sprite/products",
    nutrition: ["100 ml", 49, 12.2, 11.7, 0, 0],
  },
  chocolate: {
    description: "An individually wrapped milk chocolate bar.",
    ingredients:
      "Sugar, cocoa butter, milk solids, cocoa solids, emulsifiers and flavourings",
    allergens: "Milk and sulphites",
    storage: dry,
    ...pack("7622202237942", "label", "ingredients"),
  },
  cookies: {
    description: "Two chocolate biscuits sandwiched around a cocoa filling.",
    ingredients:
      "Wheat flour, sugar, palm oil, maize starch, cocoa, milk solids, raising agents and salt",
    allergens: "Wheat and milk",
    storage: dry,
    nutrition: ["100 g", 492, 73.4, 37, 19.9, 4.7],
    ...pack("8901063139329", "label", "ingredients"),
  },
  milk: {
    description: "A single serving of toned milk for a drink or breakfast.",
    ingredients: "Toned milk",
    allergens: "Milk",
    storage: "Keep chilled and follow the bottle instructions after opening.",
    nutrition: ["180 ml bottle", 104, 8.6, 8.6, 5.4, 5.4],
    ...pack("8901262153577", "label"),
  },
  coke: {
    description: "Original cola in a resealable bottle. Contains caffeine.",
    ingredients:
      "Carbonated water, sugar, acidity regulator, caffeine, colour and flavourings",
    allergens: verify,
    storage: cool,
    source: cocaCola + "coca-cola/products-coca-cola",
    nutrition: ["100 ml", 44, 10.9, 10.6, 0, 0],
  },
  thums: {
    description: "A boldly flavoured caffeinated cola for sharing.",
    ingredients:
      "Carbonated water, sugar, acidity regulator, caffeine, colour and flavourings",
    allergens: verify,
    storage: cool,
    source: cocaCola + "thums-up/products-thums-up",
    nutrition: ["100 ml", 42, 10.6, 10.4, 0, 0],
  },
  banana: {
    description: "Whole bananas, sold by weight. Ripeness and size vary.",
    ingredients: "Bananas",
    allergens: verify,
    storage: "Keep at room temperature until ripe.",
    nutrition: ["1 medium banana, 126 g edible portion", 110, 30, 19, 0, 1],
    source: fruit,
  },
  apple: {
    description: "Fresh red apples, sold by weight. Size and variety vary.",
    ingredients: "Apples",
    allergens: verify,
    storage: "Keep chilled. Wash before eating.",
    nutrition: ["1 large apple, 242 g edible portion", 130, 34, 25, 0, 1],
    source: fruit,
  },
  noodles: {
    description: "Two servings of quick-cook noodles with masala seasoning.",
    ingredients: "Wheat flour, palm oil, salt, wheat gluten and seasoning mix",
    allergens: "Wheat. Check seasoning sachet for additional allergens.",
    storage: dry,
    nutrition: ["100 g dry", 384, 59.6, 1.8, 12.5, 8.2],
    ...pack("8901058023787", "label", "ingredients"),
  },
  maggi: {
    labelNote:
      "The manufacturer lists up to 15% of daily iron needs in a 70 g pack.",
    labelSource: "https://www.maggi.in/en/from-our-kitchen/",
    description:
      "Single pack of quick-cook noodles with a separate masala sachet.",
    ingredients:
      "Wheat flour, palm oil, salt, wheat gluten, peanut protein and spices",
    allergens: "Wheat and peanuts",
    storage: dry,
    ...pack("8901058851298", "ingredients", "label"),
  },
  lassi: {
    labelNote: "The 250 ml carton lists 15 g of protein.",
    description: "A mango-flavoured cultured dairy drink with sweeteners.",
    ingredients:
      "Milk solids, water, sweeteners, mango fruit compound, stabilisers and culture",
    allergens: "Milk",
    storage: "Serve chilled. Follow carton directions once opened.",
    ...pack("8901262152945", "ingredients"),
  },
  buttercookies: {
    description: "Crisp butter cookies to dunk into a cup of chai.",
    ingredients:
      "Wheat flour, palm oil, sugar, invert syrup, butter, milk solids and flavourings",
    allergens: "Wheat, milk and soy",
    storage: dry,
    nutrition: ["100 g", 500, 69.5, 20.8, 21.7, 6.8],
    ...pack("8901063092686", "label", "ingredients"),
  },
  star: {
    description: "A chewy caramel and chocolate bar in a single serving.",
    ingredients:
      "Sugar, glucose, milk solids, oil, cocoa butter and emulsifiers",
    allergens: "Milk, soy and sulphites",
    storage: dry,
    nutrition: ["100 g", 444, 72.9, 55.5, 15.9, 3.3],
    ...pack("7622202318078", "label", "ingredients"),
  },
  curd: {
    description:
      "Plain curd made with toned milk. Pair with rice or use for raita.",
    ingredients: "Pasteurised toned milk, milk solids and active culture",
    allergens: "Milk",
    storage: "Keep refrigerated.",
    nutrition: ["140 g pack", 91, 6.4, 6.4, 4.3, 5.6],
    ...pack("8901262202169", "label", "ingredients"),
  },
  bread: {
    description: "Sliced white bread for toast and grilled sandwiches.",
    ingredients: "Wheat flour, water, yeast, sugar, oil and salt",
    allergens: "Wheat",
    storage: "Reseal after opening. Store in a cool, dry place.",
  },
  butter: {
    description: "A salted dairy spread for toast, parathas and pav.",
    ingredients: "Milk cream and salt",
    allergens: "Milk",
    storage: "Keep refrigerated.",
  },
  coffee: {
    description:
      "Ground coffee and chicory for a South Indian filter. Serving suggestion shown.",
    ingredients: "Roasted coffee and chicory",
    allergens: verify,
    storage: "Keep airtight away from heat and moisture.",
  },
  water: {
    description:
      "Plain sparkling soda water for mixing with juice or fresh lime.",
    ingredients: "Carbonated water and mineral salts",
    allergens: verify,
    storage: cool,
    source: cocaCola + "kinley/product-kinley",
    nutrition: ["100 ml", 0, 0, 0, 0, 0],
  },
};

export const products: Product[] = stock.map(
  ([id, name, brand, pack, category, price, mrp, stock]) => {
    const info = details[id];
    const packaged = info.labels || info.source?.startsWith(cocaCola);
    const image = `/catalogue/${packaged ? "market/" : ""}${id}.webp`;
    const extras =
      info.labels?.map((key) => `/catalogue/market/${id}-${key}.webp`) ?? [];
    if (["apple", "banana", "tea", "chips", "butter", "bread"].includes(id))
      extras.push(`/catalogue/${id}2.webp`);
    if (["coke", "thums"].includes(id)) extras.push("/catalogue/cola.webp");
    if (["water", "soda"].includes(id))
      extras.push("/catalogue/sparkling.webp");
    if (id === "coffee") extras.push("/catalogue/foam.webp");
    if (["bread", "butter"].includes(id)) extras.push("/catalogue/toast2.webp");
    return {
      ...info,
      id,
      name,
      brand,
      pack,
      category,
      image,
      stock,
      gallery: [image, ...extras],
      price: price * 100,
      mrp: mrp * 100,
    };
  },
);
