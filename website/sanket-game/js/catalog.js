export const CATEGORIES = [
  { title: "🍎 Fruits", subtitle: "Fresh and juicy picks", items: [
    ["apple", "Red Apple", "1 piece", 25, ["apple"], "🍎"],
    ["banana", "Banana", "1 dozen", 50, ["banana"], "🍌"],
    ["orange", "Sweet Orange", "1 kg", 80, ["orange"], "🍊"],
    ["mango", "Mango", "1 kg", 120, ["mango"], "🥭"],
    ["grapes", "Green Grapes", "500 g", 65, ["grape", "grapes"], "🍇"],
  ]},
  { title: "🥕 Vegetables", subtitle: "Colourful everyday vegetables", items: [
    ["tomato", "Tomato", "1 kg", 40, ["tomato"], "🍅"],
    ["potato", "Potato", "1 kg", 35, ["potato"], "🥔"],
    ["onion", "Red Onion", "1 kg", 45, ["onion"], "🧅"],
    ["carrot", "Carrot", "500 g", 30, ["carrot"], "🥕"],
    ["cucumber", "Cucumber", "500 g", 25, ["cucumber"], "🥒"],
  ]},
  { title: "🥛 Dairy & Bakery", subtitle: "Milk, cheese and breakfast favourites", items: [
    ["milk", "Fresh Milk", "1 litre", 60, ["milk"], "🥛"],
    ["curd", "Plain Curd", "400 g", 35, ["curd", "yogurt", "yoghurt"], "🥣"],
    ["butter", "Butter", "100 g", 55, ["butter"], "🧈"],
    ["cheese", "Cheese Slices", "1 pack", 90, ["cheese"], "🧀"],
    ["bread", "Brown Bread", "1 loaf", 40, ["bread"], "🍞"],
  ]},
  { title: "🌾 Rice & Pantry", subtitle: "Kitchen basics for every home", items: [
    ["rice", "White Rice", "1 kg", 80, ["rice"], "🍚"],
    ["atta", "Whole Wheat Flour (Atta)", "1 kg", 45, ["atta", "flour", "wheat"], "🌾"],
    ["oil", "Cooking Oil", "1 litre", 150, ["oil"], "🫗"],
    ["sugar", "White Sugar", "1 kg", 50, ["sugar"], "🧂"],
    ["dal", "Toor Dal", "1 kg", 140, ["dal", "lentil"], "🫘"],
  ]},
  { title: "🍪 Snacks & Drinks", subtitle: "Little treats and tea-time snacks", items: [
    ["biscuits", "Marie Biscuits", "1 pack", 30, ["biscuit", "biscuits"], "🍪"],
    ["tea", "Black Tea", "250 g", 120, ["tea"], "🍵"],
    ["juice", "Orange Juice", "1 litre", 90, ["juice"], "🧃"],
    ["chips", "Potato Chips", "1 pack", 20, ["chips"], "🥔"],
    ["chocolate", "Milk Chocolate", "1 bar", 45, ["chocolate"], "🍫"],
  ]},
  { title: "🏍️ Bikes & Cars", subtitle: "Dream rides for your big shopping challenge", items: [
    ["bicycle", "Kids Bicycle", "1 bicycle", 12000, ["bicycle", "cycle"], "🚲"],
    ["scooter", "Scooter", "1 scooter", 85000, ["scooter"], "🛵"],
    ["motorbike", "Motorbike", "1 bike", 125000, ["motorbike", "motorcycle", "bike"], "🏍️"],
    ["electricbike", "Electric Bike", "1 electric bike", 145000, ["electric bike", "ebike"], "⚡"],
    ["hatchback", "Family Hatchback Car", "1 car", 650000, ["hatchback", "car"], "🚗"],
    ["suv", "Family SUV", "1 SUV", 1250000, ["suv", "sports utility vehicle"], "🚙"],
  ]},
];

export const ITEMS = CATEGORIES.flatMap((category) =>
  category.items.map((row) => ({
    id: row[0],
    name: row[1],
    unit: row[2],
    price: row[3],
    words: row[4],
    emoji: row[5],
  }))
);

export const SPOKEN_ALIASES = {
  apple: ["apple", "apples", "app", "seb", "सेब", "સફરજન"],
  banana: ["banana", "bananas", "kela", "kele", "केला", "केले", "કેળાં", "કેળા", "કેળું"],
  orange: ["orange", "oranges", "santra", "संतरा", "સંતરું"],
  mango: ["mango", "mangoes", "aam", "आम", "કેરી"],
  grapes: ["grape", "grapes", "angoor", "अंगूर", "દ્રાક્ષ"],
  tomato: ["tomato", "tomatoes", "tamatar", "टमाटर", "ટામેટાં"],
  potato: ["potato", "potatoes", "aloo", "आलू", "બટાકા"],
  onion: ["onion", "onions", "pyaz", "प्याज", "प्याज़", "ડુંગળી"],
  carrot: ["carrot", "carrots", "gajar", "गाजर", "ગાજર"],
  cucumber: ["cucumber", "kheera", "खीरा", "કાકડી"],
  milk: ["milk", "doodh", "dudh", "दूध", "દૂધ"],
  curd: ["curd", "yogurt", "yoghurt", "दही", "દહીં"],
  butter: ["butter", "मक्खन", "માખણ"],
  cheese: ["cheese", "चीज", "ચીઝ"],
  bread: ["bread", "ब्रेड", "બ્રેડ"],
  rice: ["rice", "चावल", "ચોખા"],
  atta: ["atta", "flour", "wheat", "आटा", "લોટ"],
  oil: ["oil", "तेल", "તેલ"],
  sugar: ["sugar", "चीनी", "ખાંડ"],
  dal: ["dal", "lentil", "दाल", "દાળ"],
  biscuits: ["biscuit", "biscuits", "मैरी बिस्कुट", "બિસ્કિટ"],
  tea: ["tea", "चाय", "ચા"],
  juice: ["juice", "जूस", "રસ", "જ્યુસ"],
  chips: ["chips", "चिप्स", "વેફર"],
  chocolate: ["chocolate", "चॉकलेट", "ચોકલેટ"],
  bicycle: ["bicycle", "cycle", "साइकिल", "સાઇકલ"],
  scooter: ["scooter", "स्कूटर", "સ્કૂટર"],
  motorbike: ["motorbike", "motorcycle", "bike", "मोटरसाइकिल", "બાઇક"],
  electricbike: ["electric bike", "ebike", "इलेक्ट्रिक बाइक", "ઇલેક્ટ્રિક બાઇક"],
  hatchback: ["hatchback", "car", "कार"],
  suv: ["suv", "sports utility vehicle", "एसयूवी"],
};

export const DISPLAY_NAMES = {
  hi: { apple: "सेब", banana: "केला", orange: "संतरा", mango: "आम", grapes: "अंगूर", tomato: "टमाटर", potato: "आलू", onion: "प्याज़", carrot: "गाजर", cucumber: "खीरा", milk: "ताज़ा दूध", curd: "दही", butter: "मक्खन", cheese: "चीज़ स्लाइस", bread: "ब्राउन ब्रेड", rice: "चावल", atta: "गेहूँ का आटा", oil: "खाना पकाने का तेल", sugar: "चीनी", dal: "तूर दाल", biscuits: "मैरी बिस्कुट", tea: "काली चाय", juice: "संतरे का जूस", chips: "आलू चिप्स", chocolate: "मिल्क चॉकलेट", bicycle: "बच्चों की साइकिल", scooter: "स्कूटर", motorbike: "मोटरसाइकिल", electricbike: "इलेक्ट्रिक बाइक", hatchback: "हैचबैक कार", suv: "एसयूवी कार" },
  gu: { apple: "સફરજન", banana: "કેળાં", orange: "સંતરું", mango: "કેરી", grapes: "દ્રાક્ષ", tomato: "ટામેટાં", potato: "બટાકા", onion: "ડુંગળી", carrot: "ગાજર", cucumber: "કાકડી", milk: "તાજું દૂધ", curd: "દહીં", butter: "માખણ", cheese: "ચીઝ સ્લાઇસ", bread: "બ્રાઉન બ્રેડ", rice: "ચોખા", atta: "ઘઉંનો લોટ", oil: "ખાદ્ય તેલ", sugar: "ખાંડ", dal: "તુવેર દાળ", biscuits: "મેરી બિસ્કિટ", tea: "કાળી ચા", juice: "નારંગીનો રસ", chips: "બટાકાની વેફર", chocolate: "મિલ્ક ચોકલેટ", bicycle: "બાળકોની સાઇકલ", scooter: "સ્કૂટર", motorbike: "મોટરસાઇકલ", electricbike: "ઇલેક્ટ્રિક બાઇક", hatchback: "હેચબેક કાર", suv: "એસયુવી કાર" },
};

export function catalogItemById(id) {
  return ITEMS.find((item) => item.id === id) || null;
}

export function catalogPayload() {
  return ITEMS.map((item) => ({
    id: item.id,
    name: item.name,
    unit: item.unit,
    aliases: SPOKEN_ALIASES[item.id] || item.words || [],
  }));
}
