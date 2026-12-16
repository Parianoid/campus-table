import type { Receipt } from "./party";
import { cityCover, cityDishes, cityMenus } from "./city-menus";

export type Restaurant = {
  name: string; area: string; cuisine: string; image: string; eta: string; slug: string;
  rating: number; reviews: number; distance: number; priceForTwo: number; address: string;
  lat: number; lng: number; prep: number; pickup: boolean; open: number; close: number;
};

function outlet(name: string, area: string, street: string, cuisine: string, image: string,
  rating: number, reviews: number, forTwo: number, lat: number, lng: number, prep: number,
  pickup = true, open = 0, close = 24): Restaurant {
  const distance = Math.round(Math.hypot((lat - 19.1072) * 111, (lng - 72.837) * 105) * 13) / 10;
  const eta = prep + Math.ceil(distance * 3) + 4;
  return {
    name, area, cuisine, image, rating, reviews, distance, lat, lng, prep, pickup, open, close,
    priceForTwo: forTwo * 100, eta: `${eta}–${eta + 10} min`, address: `${street}, ${area}, Mumbai`,
    slug: name.toLowerCase().replaceAll("&", "and").replace(/[^a-z0-9 ]/g, "").replaceAll(" ", "-"),
  };
}

// Competition fixtures. Prices, locations, ratings, recipes and service hours are illustrative.
const cityBranches = cityMenus.map(([name, area, street, cuisine, cost, lat, lng, from, until, menu], i) =>
  outlet(name, area, street, cuisine, cityCover(menu),
    (40 + (name.length + i * 5) % 10) / 10, 156 + i * 39, cost, lat, lng,
    cost < 500 ? 10 : cost < 1500 ? 16 : 23, cost < 2000, from, until),
);

export const restaurants = [
  outlet("Momo Junction", "Vile Parle", "SV Road", "Dumplings", "momos", 4.5, 834, 330, 19.105, 72.842, 12),
  outlet("Wok & Roll", "Juhu", "Gulmohar Road", "Momos and kathi rolls", "roll", 4.3, 523, 350, 19.111, 72.831, 15),
  outlet("Bandra Fry Co.", "Bandra", "Linking Road", "Fried chicken", "chicken", 4.6, 1223, 420, 19.073, 72.836, 14, false),
  outlet("Gulmohar Lunch Club", "Juhu", "JVPD Scheme", "North Indian", "paneer", 4.4, 326, 380, 19.114, 72.83, 16),
  outlet("Parle Pav House", "Vile Parle", "Bhakti Vedanta Road", "Mumbai street food", "pav-bhaji", 4.7, 1330, 260, 19.105, 72.835, 9),
  outlet("Irla Dum Kitchen", "Irla", "Irla Market", "Dum biryani", "biryani", 4.6, 711, 460, 19.111, 72.839, 19, false),
  outlet("Amar Fast Food", "Juhu", "3 Gulmohar Road, JVPD Scheme", "South Indian", "dosa", 4.4, 1662, 250, 19.107, 72.837, 12, true, 7, 24),
  outlet("Ramdev", "Vile Parle", "115 SV Road, Irla", "Punjabi", "tikka", 4.3, 456, 350, 19.108, 72.84, 15, true, 10, 23),
  outlet("The Burger Bench", "Santacruz", "Tilak Road", "Burgers", "burger", 4.2, 638, 390, 19.09, 72.837, 14),
  outlet("Slice Society", "Andheri", "Azad Nagar", "Pizza", "pizza", 4.5, 487, 520, 19.126, 72.838, 18, false, 11, 24),
  outlet("After Class", "Juhu", "North South Road", "Desserts", "brownie", 4.8, 891, 290, 19.109, 72.832, 8),
  outlet("Chai on Ninth", "Vile Parle", "Ninth Road", "Tea and toast", "chai", 4.1, 256, 160, 19.104, 72.838, 7, true, 6, 22),
  outlet("Juhu Juice Bar", "Juhu", "Juhu Beach", "Fresh juices", "juice", 4.3, 925, 240, 19.099, 72.827, 9, true, 8, 23),
  ...cityBranches,
];

const originalPhotos = new Set(["momos", "roll", "chicken", "paneer", "pav-bhaji", "biryani"]);
export function photo(key: string) {
  if (originalPhotos.has(key)) return `/food/${key}.jpg`;
  if (key === "thali") return "/food/thali.png";
  return `/catalogue/${key}.webp`;
}

export type Dish = {
  id: string; name: string; vendor: string; portion: string; kind: string; price: number;
  offer: number | null; rating: string; reviews: number; note: string; image: string; veg: boolean;
  ingredients: string[]; allergens: string[]; serves: number; vegan: boolean; jain: boolean;
  noOnion: boolean; method: string; stock: number; protein?: number;
  components?: { name: string; price: number; stock: number }[];
};

type Recipe = [
  id: string, name: string, image: string, portion: string, price: number, ingredients: string,
  allergens: string, method: string,
  options?: {
    offer?: number; rating?: string; reviews?: number; serves?: number; meat?: boolean;
    vegan?: boolean; jain?: boolean; noOnion?: boolean; note?: string; stock?: number;
    components?: [string, number][];
  },
];

function section(restaurant: number, kind: string, recipes: Recipe[]): Dish[] {
  return recipes.map(([id, name, image, portion, price, ingredients, allergens, method, config = {}], index) => ({
    id, name, image, portion, price: price * 100, method, kind, vendor: restaurants[restaurant].name,
    ingredients: ingredients.split(", "), allergens: allergens ? allergens.split(", ") : [],
    offer: config.offer ? config.offer * 100 : null,
    rating: config.rating ?? (4 + ((id.length + index + restaurant) % 9) / 10).toFixed(1),
    reviews: config.reviews ?? 18 + restaurant * 9 + index * 13 + id.length,
    note: config.note ?? `${method} with ${ingredients}.`,
    veg: !config.meat, serves: config.serves ?? 1, stock: config.stock ?? 24,
    vegan: !!config.vegan, jain: !!config.jain, noOnion: !!config.noOnion || !!config.jain,
    components: config.components?.map(([name, cost]) => ({ name, price: cost * 100, stock: 12 })),
  }));
}

export const dishes: Dish[] = [
  ...section(0, "Momos", [
    ["momos-six", "Steamed veg momos", "momos", "6 pieces", 180, "cabbage, carrot, ginger", "Wheat, Soy", "Steamed", { offer: 145, rating: "4.5", reviews: 84, vegan: true, note: "Thin wrappers with a crunchy vegetable filling." }],
    ["corn-momos", "Corn & cheese momos", "momo", "6 pieces", 189, "sweet corn, cheese, pepper", "Wheat, Milk", "Steamed", { jain: true }],
    ["chicken-momos", "Chicken momos", "momo", "6 pieces", 219, "chicken, chives, ginger", "Wheat, Soy", "Steamed", { meat: true }],
    ["paneer-momos", "Paneer chilli momos", "momos", "8 pieces", 229, "paneer, peppers, green chilli", "Wheat, Milk", "Steamed", { noOnion: true }],
  ]),
  ...section(0, "Starters", [
    ["springroll", "Veg spring rolls", "spring", "4 pieces", 115, "carrot, cabbage, garlic", "Wheat, Soy", "Fried", { vegan: true }],
    ["chilli", "Chilli chicken", "chilli", "200 g", 210, "chicken, onion, peppers", "Wheat, Soy, Egg", "Wok-tossed", { meat: true }],
  ]),
  ...section(0, "Beverages", [
    ["m-cola", "Chilled cola", "cola", "250 ml", 40, "cola syrup, soda", "", "Chilled"],
  ]),
  ...section(0, "Combos", [
    ["momo-combo", "Momos & cola", "momo", "6 pieces + 250 ml", 195, "cabbage, carrot, ginger, cola", "Wheat, Soy", "Steamed", { components: [["6 veg momos", 180], ["Cola", 40]] }],
  ]),
  ...section(1, "Momos", [
    ["momos-ten", "Steamed veg momos", "momos", "10 pieces", 198, "cabbage, garlic, carrot", "Wheat, Soy", "Steamed", { rating: "4.3", reviews: 52, serves: 2, vegan: true, note: "Generous portion. Chilli dip comes on the side." }],
    ["w-momos", "Schezwan chicken momos", "momo", "8 pieces", 229, "chicken, red chilli, garlic", "Wheat, Soy", "Steamed", { meat: true }],
  ]),
  ...section(1, "Rolls", [
    ["roll", "Paneer kathi roll", "roll", "1 roll", 139, "paneer, peppers, mint", "Wheat, Milk", "Griddled", { noOnion: true }],
    ["frankie", "Mumbai masala frankie", "roll", "1 roll", 109, "potato, coriander, chilli", "Wheat", "Griddled", { vegan: true, offer: 99 }],
    ["egg-roll", "Double egg roll", "roll", "1 roll", 129, "egg, onion, chaat masala", "Wheat, Egg", "Griddled", { meat: true }],
    ["chicken-roll", "Smoky chicken roll", "roll", "1 roll", 169, "chicken, onion, mint", "Wheat, Milk", "Grilled", { meat: true }],
  ]),
  ...section(1, "Chinese", [
    ["manchurian", "Chicken Manchurian", "manchurian", "220 g", 219, "chicken, soy sauce, ginger", "Wheat, Soy, Egg", "Wok-tossed", { meat: true }],
    ["wraps", "Crunchy spring rolls", "spring", "6 pieces", 169, "bell pepper, carrot, slaw", "Wheat, Soy", "Fried"],
  ]),
  ...section(2, "Chicken", [
    ["chicken", "Crispy fried chicken", "chicken", "4 pieces", 219, "chicken, pepper, paprika", "Wheat, Egg", "Fried", { meat: true, rating: "4.6", reviews: 109, note: "Crispy coating with a spicy finish." }],
    ["chicken-share", "Crispy fried chicken", "chicken", "8 pieces", 399, "chicken, pepper, paprika", "Wheat, Egg", "Fried", { meat: true, serves: 2, rating: "4.4", reviews: 31 }],
    ["wings", "Buffalo wings", "wings", "6 pieces", 235, "chicken, cayenne, butter", "Milk", "Fried", { meat: true, offer: 199 }],
    ["bbq", "Barbecue wings", "wings", "6 pieces", 249, "chicken, barbecue glaze, chilli", "Soy", "Grilled", { meat: true }],
  ]),
  ...section(2, "Sides", [
    ["b-fries", "Cajun fries", "fries", "150 g", 95, "potato, paprika, thyme", "", "Fried", { vegan: true }],
    ["b-cola", "Cola on ice", "cola", "250 ml", 45, "cola syrup, soda", "", "Chilled"],
    ["b-lemon", "House lemonade", "lemon", "300 ml", 69, "lemon, sugar, mint", "", "Chilled"],
  ]),
  ...section(2, "Combos", [
    ["bucket", "Wings for four", "wings", "12 wings + 2 fries", 565, "chicken, butter, potato", "Milk", "Fried", { meat: true, serves: 4, components: [["12 buffalo wings", 470], ["2 Cajun fries", 190]] }],
  ]),
  ...section(3, "Starters", [
    ["momos-eight", "Steamed veg momos", "momos", "8 pieces", 172, "cabbage, ginger, tomato", "Wheat, Soy", "Steamed", { rating: "4.2", reviews: 29, note: "Served with a roasted tomato dip." }],
    ["g-tikka", "Ajwaini paneer tikka", "tikka", "6 pieces", 185, "paneer, carom seeds, curd", "Milk", "Grilled", { jain: true }],
  ]),
  ...section(3, "Curries", [
    ["paneer", "Paneer butter masala", "paneer", "1 bowl", 179, "paneer, tomato, cashew", "Milk, Tree nuts", "Simmered", { offer: 159, noOnion: true, rating: "4.6", reviews: 36 }],
    ["palak", "Palak paneer", "palak", "1 bowl", 165, "spinach, cream, paneer", "Milk", "Simmered", { noOnion: true }],
    ["dal-makhani", "Dal makhani", "dal", "1 bowl", 145, "black lentils, butter, cream", "Milk", "Slow-cooked"],
  ]),
  ...section(3, "Student specials", [
    ["paneer-rice", "Paneer butter masala with rice", "paneer", "1 meal", 218, "paneer, tomato, cashew, rice", "Milk, Tree nuts", "Simmered", { rating: "4.4", reviews: 21, components: [["Paneer butter masala", 179], ["Steamed rice", 69]] }],
    ["lunch-thali", "Gulmohar lunch thali", "thali", "1 thali", 185, "dal, rice, 2 rotis, sabzi", "Milk, Wheat", "Cooked to order", { jain: true }],
    ["student-thali", "Student thali", "thali", "1 thali", 149, "dal, rice, 2 rotis", "Wheat, Milk", "Cooked to order", { noOnion: true }],
  ]),
  ...section(4, "Pav bhaji", [
    ["pav", "Butter pav bhaji", "pav-bhaji", "2 pav", 115, "potato, tomato, butter, pav", "Wheat, Milk", "Griddled", { rating: "4.7", reviews: 62, note: "Bhaji is packed apart from the pav." }],
    ["pav-jain", "Jain pav bhaji", "pav-bhaji", "2 pav", 129, "raw banana, peas, butter, pav", "Wheat, Milk", "Griddled", { jain: true, rating: "4.5", reviews: 18 }],
    ["pav-cheese", "Cheese pav bhaji", "pav-bhaji", "2 pav", 149, "potato, cheese, tomato, pav", "Wheat, Milk", "Griddled", { offer: 139 }],
  ]),
  ...section(4, "Chaat", [
    ["vada-pav", "Vada pav", "pav", "1 piece", 35, "potato, gram flour, garlic", "Wheat, Peanuts", "Fried", { vegan: true }],
    ["sev-puri", "Dahi sev puri", "chaat", "6 pieces", 79, "curd, sev, tamarind", "Wheat, Milk", "Assembled"],
    ["samosas", "Punjabi samosas", "samosa", "2 pieces", 59, "potato, peas, cumin", "Wheat", "Fried", { vegan: true }],
  ]),
  ...section(4, "Beverages", [
    ["p-cola", "Cola", "cola", "250 ml", 40, "cola syrup, soda", "", "Chilled"],
  ]),
  ...section(4, "Combos", [
    ["pav-combo", "Pav bhaji & cold drink", "pav-bhaji", "2 pav + 250 ml", 139, "potato, tomato, butter, pav, cola", "Wheat, Milk", "Griddled", { components: [["Butter pav bhaji", 115], ["Cola", 40]] }],
  ]),
  ...section(5, "Biryani", [
    ["biryani", "Chicken dum biryani", "biryani", "400 g", 235, "chicken, basmati rice, saffron", "Milk", "Dum-cooked", { meat: true, rating: "4.6", reviews: 71, offer: 210, note: "Raita on the side." }],
    ["biryani-share", "Chicken dum biryani", "biryani", "750 g", 389, "chicken, basmati rice, saffron", "Milk", "Dum-cooked", { meat: true, serves: 2 }],
    ["egg-biryani", "Egg masala biryani", "biryani", "350 g", 195, "egg, rice, cardamom", "Milk, Egg", "Dum-cooked", { meat: true }],
    ["biryani-hot", "Chicken 65 biryani", "biryani", "450 g", 269, "chicken, rice, red chilli", "Milk, Wheat", "Dum-cooked", { meat: true }],
  ]),
  ...section(5, "Add-ons", [
    ["raita", "Cucumber raita", "raita", "100 g", 39, "curd, cucumber, cumin", "Milk", "Chilled", { jain: true }],
    ["jamun", "Gulab jamun", "gulab", "2 pieces", 69, "khoya, rose syrup, flour", "Milk, Wheat", "Fried"],
    ["dum-lassi", "Salt lassi", "lassi", "250 ml", 59, "curd, rock salt, cumin", "Milk", "Churned"],
  ]),
  ...section(5, "Combos", [
    ["dum-combo", "Dum biryani feast", "biryani", "400 g + 2 sides", 279, "chicken, rice, curd, khoya", "Milk, Wheat", "Dum-cooked", { meat: true, components: [["Chicken biryani", 235], ["Extra raita", 39], ["2 gulab jamuns", 69]] }],
  ]),
  ...section(6, "South Indian", [
    ["dosa", "Masala dosa", "dosa", "1 dosa", 110, "rice, urad dal, potato, curry leaves", "Mustard", "Griddled", { vegan: true, noOnion: true }],
    ["mysore", "Mysore masala dosa", "dosa", "1 dosa", 135, "rice, potato, garlic, chilli", "Mustard", "Griddled", { offer: 119, vegan: true }],
    ["idli", "Idli sambar", "idli", "3 pieces", 75, "rice, urad dal, lentils", "Mustard", "Steamed", { vegan: true, noOnion: true }],
    ["medu", "Medu vada", "vada", "2 pieces", 85, "urad dal, pepper, curry leaves", "Mustard", "Fried", { vegan: true }],
    ["uttapam", "Mini tomato uttapam", "uttapam", "4 pieces", 115, "rice, tomato, capsicum", "Mustard", "Griddled", { jain: true, vegan: true }],
  ]),
  ...section(6, "Snacks", [
    ["amar-pav", "Amar pav bhaji", "pav-bhaji", "2 pav", 145, "potato, tomato, butter, pav", "Milk, Wheat", "Griddled"],
    ["amar-sandwich", "Bombay cheese toast", "toast", "1 sandwich", 129, "bread, cheese, cucumber, tomato", "Milk, Wheat", "Grilled", { jain: true }],
  ]),
  ...section(6, "Beverages", [
    ["filter", "Filter coffee", "coffee", "150 ml", 49, "coffee, milk, sugar", "Milk", "Brewed"],
  ]),
  ...section(6, "Combos", [
    ["dosa-combo", "Dosa & filter coffee", "dosa", "1 dosa + 150 ml", 139, "rice, potato, coffee, milk", "Milk, Mustard", "Griddled", { components: [["Masala dosa", 110], ["Filter coffee", 49]] }],
  ]),
  ...section(7, "Curries", [
    ["ramdev-paneer", "Paneer makhani", "paneer", "250 g", 195, "paneer, butter, tomato", "Milk, Tree nuts", "Simmered", { jain: true }],
    ["punjabi-chole", "Amritsari chole", "chole", "250 g", 149, "chickpeas, tea, mango powder", "", "Slow-cooked", { vegan: true, noOnion: true }],
    ["ramdev-dal", "Dal bukhara", "dal", "250 g", 159, "black lentils, cream, butter", "Milk", "Slow-cooked", { offer: 135 }],
    ["ramdev-palak", "Saag paneer", "palak", "250 g", 189, "spinach, mustard greens, paneer", "Milk, Mustard", "Simmered"],
  ]),
  ...section(7, "Breads & rice", [
    ["butter-naan", "Butter naan", "naan", "1 naan", 45, "flour, butter, curd", "Wheat, Milk", "Tandoor-baked", { jain: true }],
    ["garlic-naan", "Garlic naan", "naan", "1 naan", 55, "flour, garlic, butter", "Wheat, Milk", "Tandoor-baked"],
    ["rice", "Steamed rice", "rice", "200 g", 75, "basmati rice", "", "Steamed", { vegan: true, jain: true }],
  ]),
  ...section(7, "Combos", [
    ["ramdev-combo", "Paneer, naan & rice", "thali", "1 meal", 269, "paneer, tomato, flour, rice", "Milk, Wheat, Tree nuts", "Cooked to order", { jain: true, components: [["Paneer makhani", 195], ["Butter naan", 45], ["Rice", 75]] }],
  ]),
  ...section(8, "Burgers", [
    ["cheeseburger", "Chicken cheeseburger", "burger", "1 burger", 189, "chicken, cheese, lettuce, bun", "Wheat, Milk, Egg", "Grilled", { meat: true, offer: 159 }],
    ["double", "Double chicken stack", "burger", "1 burger", 255, "2 chicken patties, cheese, pickles", "Wheat, Milk, Egg", "Grilled", { meat: true }],
    ["club", "Chicken club sandwich", "toastie", "1 sandwich", 165, "chicken, tomato, bread", "Wheat, Egg", "Grilled", { meat: true }],
    ["veggie", "Garden cheese toast", "sandwich", "1 sandwich", 129, "peppers, cheese, bread", "Milk, Wheat", "Grilled", { jain: true }],
  ]),
  ...section(8, "Sides", [
    ["salt-fries", "Sea salt fries", "fries", "120 g", 75, "potato, sea salt", "", "Fried", { vegan: true }],
    ["lemonade", "Classic lemonade", "lemon", "250 ml", 59, "lemon, cane sugar", "", "Chilled"],
    ["bench-cola", "Cola", "cola", "250 ml", 45, "cola syrup, soda", "", "Chilled"],
  ]),
  ...section(8, "Combos", [
    ["burger-combo", "Burger, fries & cola", "burger", "1 burger + 2 sides", 245, "chicken, cheese, potato, cola", "Wheat, Milk, Egg", "Grilled", { meat: true, components: [["Chicken cheeseburger", 189], ["Sea salt fries", 75], ["Cola", 45]] }],
  ]),
  ...section(9, "Pizza", [
    ["marg", "Margherita", "pizza", "8 inch", 199, "tomato, mozzarella, basil", "Wheat, Milk", "Stone-baked", { jain: true, offer: 175 }],
    ["pizza-basil", "Basil & cherry tomato", "pizza", "12 inch", 345, "basil, mozzarella, cherry tomato", "Milk, Wheat", "Stone-baked", { jain: true, serves: 2 }],
    ["pizza-chilli", "Chilli cheese pizza", "cheese", "10 inch", 295, "red chilli, mozzarella, peppers", "Milk, Wheat", "Stone-baked", { noOnion: true }],
    ["pizza-cheese", "Three cheese pizza", "cheese", "12 inch", 365, "cheddar, mozzarella, ricotta", "Milk, Wheat", "Stone-baked", { jain: true, serves: 2 }],
  ]),
  ...section(9, "Add-ons", [
    ["garlic", "Garlic bread", "garlic", "4 pieces", 119, "bread, garlic, butter", "Wheat, Milk", "Toasted"],
    ["pizza-fries", "Oregano fries", "fries", "140 g", 95, "potato, oregano", "", "Fried", { vegan: true }],
    ["pizza-brownie", "Fudge brownie", "brownie", "80 g", 99, "cocoa, butter, flour", "Wheat, Milk, Soy", "Baked"],
  ]),
  ...section(9, "Combos", [
    ["pizza-combo", "Family pizza night", "pizza", "2 pizzas + 4 toasts", 729, "tomato, mozzarella, basil, garlic", "Wheat, Milk", "Stone-baked", { serves: 4, components: [["2 basil & cherry tomato pizzas", 690], ["Garlic bread", 119]] }],
  ]),
  ...section(10, "Desserts", [
    ["brownie", "Dark chocolate brownie", "brownie", "90 g", 115, "dark chocolate, butter, flour", "Milk, Wheat, Soy", "Baked", { offer: 95 }],
    ["walnut", "Walnut brownie", "brownie", "100 g", 139, "walnuts, cocoa, flour", "Tree nuts, Milk, Wheat", "Baked"],
    ["kulfi", "Matka kulfi", "kulfi", "100 ml", 89, "milk, saffron, pistachio", "Milk, Tree nuts", "Frozen"],
    ["ice", "Vanilla cone", "ice", "1 cone", 75, "milk, vanilla, wafer", "Milk, Wheat", "Frozen"],
    ["jamun-ice", "Warm gulab jamun", "gulab", "3 pieces", 85, "khoya, cardamom, rose syrup", "Milk, Wheat", "Fried"],
  ]),
  ...section(10, "Milkshakes", [
    ["strawberry", "Strawberry milkshake", "shake", "300 ml", 149, "strawberries, milk, vanilla", "Milk", "Blended"],
    ["berry", "Strawberry ice cream shake", "shake", "400 ml", 189, "strawberries, ice cream, milk", "Milk", "Blended"],
    ["mocha", "Coffee affogato", "mocha", "180 ml", 155, "espresso, vanilla ice cream", "Milk", "Brewed"],
  ]),
  ...section(11, "Tea & coffee", [
    ["chai", "Cutting chai", "chai", "90 ml", 25, "black tea, milk, ginger", "Milk", "Brewed"],
    ["masala-tea", "Masala chai", "chai", "180 ml", 45, "tea, milk, cinnamon, cloves", "Milk", "Brewed"],
    ["kaapi", "South Indian filter kaapi", "coffee", "150 ml", 55, "coffee, milk, chicory", "Milk", "Brewed"],
  ]),
  ...section(11, "Snacks", [
    ["cheese-toast", "Grilled cheese sandwich", "sandwich", "1 sandwich", 89, "cheddar, bread, butter", "Wheat, Milk", "Grilled", { jain: true }],
    ["toast", "Mumbai vegetable toast", "toast", "1 sandwich", 75, "bread, tomato, cucumber, chutney", "Wheat, Milk", "Toasted", { noOnion: true, offer: 65 }],
    ["chai-pav", "Chutney vada pav", "pav", "1 piece", 39, "potato, garlic, peanuts", "Peanuts, Wheat", "Fried"],
    ["chai-samosa", "Masala samosa", "samosa", "1 piece", 29, "potato, peas, ginger", "Wheat", "Fried", { vegan: true }],
  ]),
  ...section(11, "Combos", [
    ["chai-combo", "Chai break for two", "chai", "2 teas + 2 samosas", 119, "tea, milk, potato, peas", "Milk, Wheat", "Brewed", { serves: 2, components: [["2 masala chai", 90], ["2 samosas", 58]] }],
  ]),
  ...section(12, "Fresh juices", [
    ["orange", "Orange juice", "juice", "250 ml", 99, "orange", "", "Freshly pressed", { vegan: true, jain: true }],
    ["orange-large", "Orange juice", "juice", "500 ml", 169, "orange", "", "Freshly pressed", { vegan: true, jain: true, serves: 2, offer: 149 }],
    ["nimbu", "Nimbu pani", "lemon", "300 ml", 65, "lemon, mint, black salt", "", "Chilled", { vegan: true, jain: true }],
    ["fruit", "Seasonal fruit bowl", "fruit", "250 g", 109, "apple, grapes, seasonal fruit", "", "Freshly cut", { vegan: true, jain: true }],
  ]),
  ...section(12, "Lassi & shakes", [
    ["salt", "Punjabi salt lassi", "lassi", "250 ml", 85, "curd, cumin, salt", "Milk", "Churned", { jain: true }],
    ["sweet", "Sweet lassi", "lassi", "300 ml", 99, "curd, sugar, cardamom", "Milk", "Churned", { jain: true }],
    ["juice-shake", "Berry milkshake", "shake", "300 ml", 145, "strawberry, milk, banana", "Milk", "Blended"],
    ["rose", "Rose milkshake", "shake", "250 ml", 125, "rose syrup, milk, cream", "Milk", "Blended", { stock: 0 }],
  ]),
  ...cityBranches.flatMap(({ name, slug }, index) => cityDishes(name, slug, cityMenus[index][9])),
];

export const money = (paise: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: paise % 100 ? 2 : 0,
}).format(paise / 100);

export const delivery = 2000;
export const tiers = [
  { name: "Mini", meal: 6900, pass: 96000 },
  { name: "Large", meal: 8200, pass: 114000 },
  { name: "Deluxe", meal: 10900, pass: 150000 },
] as const;
export const slots = ["1:05 PM", "1:20 PM", "1:40 PM", "2:00 PM"];

export type Pickup = {
  id: string; name: string; slot: string; variant: string; meal: string;
  status: "Scheduled" | "Ready" | "Collected" | "Cancelled"; pass: boolean; total: number;
};
export type EventOrder = { id: string; name: string; total: number; jain: number; date: string; status: "Requested" | "Confirmed" };
export type FoodOrder = { id: string; detail: string; total: number; orderType?: "Party" | "Instamart"; receipt?: Receipt };
type Pass = { tier: string; used: number; expires: number };
export type CampusData = { pickup: Pickup[]; events: EventOrder[]; food: FoodOrder[]; pass: Pass | null };
const initial: CampusData = { pickup: [], events: [], food: [], pass: null };
const key = "campus-table-demo-v1";
let cachedText: string | null = null;
let cachedData = initial;

export function readCampus() {
  const raw = localStorage.getItem(key);
  if (raw === cachedText) return cachedData;
  cachedText = raw;
  try { cachedData = raw ? JSON.parse(raw) : initial; }
  catch { cachedData = initial; }
  return cachedData;
}
export const campusFallback = () => initial;
export function subscribeCampus(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(key, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(key, listener);
  };
}
export function updateCampus(update: (data: CampusData) => CampusData) {
  localStorage.setItem(key, JSON.stringify(update(readCampus())));
  window.dispatchEvent(new Event(key));
}
export function remaining(data: CampusData, now = Date.now()) {
  if (!data.pass || data.pass.expires <= now) return 0;
  const held = data.pickup.filter((order) => order.pass && ["Scheduled", "Ready"].includes(order.status)).length;
  return 15 - data.pass.used - held;
}
