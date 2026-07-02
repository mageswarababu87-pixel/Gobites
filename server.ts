import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { 
  User, 
  Shop, 
  Product, 
  Order, 
  Coupon, 
  Review, 
  FeatureFlags, 
  AuditLog,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  FulfillmentType,
  OrderItem
} from "./src/types";

dotenv.config();

const app = express();
const PORT = 3000;

// Parse JSON payloads
app.use(express.json());

// Initialize Google GenAI client if API key is present
const geminiApiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (geminiApiKey && geminiApiKey !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Google GenAI client initialized successfully.");
  } catch (err) {
    console.error("Failed to initialize Google GenAI client:", err);
  }
} else {
  console.log("No GEMINI_API_KEY found or default key used. AI Recommendations will use procedural backup engine.");
}

// ==========================================
// STATEFUL IN-MEMORY DATABASE (Pre-seeded)
// ==========================================

let featureFlags: FeatureFlags = {
  ONLINE_PAYMENTS: false,
  HOME_DELIVERY: false,
  WALLET: false,
  LOYALTY_POINTS: false,
  AI_RECOMMENDATIONS: false,
  DARK_MODE: true,
  GST_SUPPORT: false,
  MULTI_CITY: false
};

let users: User[] = [
  {
    uid: "user_customer",
    name: "Mageswara Babu",
    email: "mageswarababu87@gmail.com",
    phone: "+91 98765 43210",
    role: "CUSTOMER",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Magesh",
    language: "en",
    createdAt: new Date().toISOString(),
    walletBalance: 750,
    loyaltyPoints: 120
  },
  {
    uid: "user_owner",
    name: "Anand Raj",
    email: "anand@gobitez.com",
    phone: "+91 98401 23456",
    role: "SHOP_OWNER",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Anand",
    language: "en",
    createdAt: new Date().toISOString(),
    walletBalance: 2500,
    loyaltyPoints: 0
  },
  {
    uid: "user_admin",
    name: "Admin Commander",
    email: "admin@gobitez.com",
    phone: "+91 90000 00000",
    role: "ADMIN",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Admin",
    language: "en",
    createdAt: new Date().toISOString(),
    walletBalance: 0,
    loyaltyPoints: 0
  }
];

let activeUserId = "user_customer";

let shops: Shop[] = [
  {
    id: "shop_1",
    name: "The Carnivore Club",
    description: "Premium local cuts, marinades, and hand-crafted specialty non-veg specialties cooked to perfection.",
    ownerId: "user_owner",
    address: {
      street: "12 Gandhi Nagar Main Road",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600020",
      latitude: 13.0067,
      longitude: 80.2578
    },
    phone: "+91 98840 11223",
    email: "carnivore@gobitez.com",
    avatar: "🥩",
    banner: "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&auto=format&fit=crop&q=80",
    category: "meat",
    isApproved: true,
    isActive: true,
    rating: 4.8,
    reviewCount: 42,
    operatingHours: {
      weekday: { open: "08:00", close: "21:00" },
      weekend: { open: "08:00", close: "22:00" }
    },
    totalOrders: 154,
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "shop_2",
    name: "Golden Grain Bakery",
    description: "Aesthetic fresh-baked sourdough breads, flaky traditional French croissants, and luxury pastries.",
    ownerId: "user_owner",
    address: {
      street: "45 Adyar Second Avenue",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600020",
      latitude: 13.0055,
      longitude: 80.2541
    },
    phone: "+91 98840 44556",
    email: "goldengrain@gobitez.com",
    avatar: "🥖",
    banner: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1200&auto=format&fit=crop&q=80",
    category: "bakery",
    isApproved: true,
    isActive: true,
    rating: 4.6,
    reviewCount: 29,
    operatingHours: {
      weekday: { open: "07:00", close: "20:00" },
      weekend: { open: "07:00", close: "21:00" }
    },
    totalOrders: 98,
    createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "shop_3",
    name: "Chennai Spice Deli",
    description: "Authentic, rich local South Indian curries, hand-pounded masalas, and slow-cooked specialty biryanis.",
    ownerId: "user_owner",
    address: {
      street: "7 Kasturibai Nagar 1st Street",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600020",
      latitude: 13.0089,
      longitude: 80.2522
    },
    phone: "+91 98840 77889",
    email: "chennaispice@gobitez.com",
    avatar: "🍲",
    banner: "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=1200&auto=format&fit=crop&q=80",
    category: "deli",
    isApproved: true,
    isActive: true,
    rating: 4.9,
    reviewCount: 65,
    operatingHours: {
      weekday: { open: "11:00", close: "22:00" },
      weekend: { open: "11:00", close: "23:00" }
    },
    totalOrders: 312,
    createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "shop_4",
    name: "The Green Bowl",
    description: "Fresh pesticide-free microgreens, premium seasonal fruits, organic cold-pressed wellness juices, and vegan macro bowls.",
    ownerId: "user_owner",
    address: {
      street: "88 Besant Nagar Beach Road",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600090",
      latitude: 13.0001,
      longitude: 80.2685
    },
    phone: "+91 98840 99001",
    email: "greenbowl@gobitez.com",
    avatar: "🥗",
    banner: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=1200&auto=format&fit=crop&q=80",
    category: "produce",
    isApproved: true,
    isActive: true,
    rating: 4.5,
    reviewCount: 18,
    operatingHours: {
      weekday: { open: "08:00", close: "19:00" },
      weekend: { open: "08:00", close: "20:00" }
    },
    totalOrders: 47,
    createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "shop_5",
    name: "Coimbatore Harvest Shop",
    description: "Seeded for multi-city discovery. Fresh farm milk, pure cold-pressed oils, and traditional sweets from Kovai.",
    ownerId: "user_owner",
    address: {
      street: "144 Avinashi Road",
      city: "Coimbatore",
      state: "Tamil Nadu",
      pincode: "641018",
      latitude: 11.0168,
      longitude: 76.9558
    },
    phone: "+91 98421 88990",
    email: "kovaiharvest@gobitez.com",
    avatar: "🥥",
    banner: "https://images.unsplash.com/photo-1595981267035-7b04ec82a897?w=1200&auto=format&fit=crop&q=80",
    category: "produce",
    isApproved: false, // Starts as pending for Admin approval demo!
    isActive: true,
    rating: 0,
    reviewCount: 0,
    operatingHours: {
      weekday: { open: "08:00", close: "21:00" },
      weekend: { open: "08:00", close: "21:00" }
    },
    totalOrders: 0,
    createdAt: new Date().toISOString()
  }
];

let products: Product[] = [
  // Shop 1: The Carnivore Club
  {
    id: "prod_101",
    shopId: "shop_1",
    name: "Ambur Style Mutton Pepper Masala",
    description: "Tender local mutton cuts slow-braised with hand-ground black pepper, curry leaves, and traditional spices.",
    category: "Curries",
    image: "https://images.unsplash.com/photo-1601050690597-df056fb4ce78?w=500&auto=format&fit=crop&q=70",
    basePrice: 380,
    discount: 10,
    finalPrice: 342,
    availableQuantity: 15,
    unit: "350g pack",
    isAvailable: true,
    isVeg: false,
    spiceLevel: "hot",
    allergens: ["Nuts"]
  },
  {
    id: "prod_102",
    shopId: "shop_1",
    name: "Nattu Kozhi Dry Roast (Country Chicken)",
    description: "Premium free-range country chicken tossed dry with shallots, red chili flakes, and sesame oil.",
    category: "Dry Roasts",
    image: "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=500&auto=format&fit=crop&q=70",
    basePrice: 320,
    discount: 0,
    finalPrice: 320,
    availableQuantity: 10,
    unit: "300g portion",
    isAvailable: true,
    isVeg: false,
    spiceLevel: "medium",
    allergens: []
  },
  {
    id: "prod_103",
    shopId: "shop_1",
    name: "Spiced Raw Mutton Keema Balls",
    description: "Ready-to-cook minced meat blend seasoned with coriander, ginger, and cumin. Perfect for curry or shallow frying.",
    category: "Ready to Cook",
    image: "https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=500&auto=format&fit=crop&q=70",
    basePrice: 280,
    discount: 5,
    finalPrice: 266,
    availableQuantity: 8,
    unit: "12 pieces",
    isAvailable: true,
    isVeg: false,
    spiceLevel: "mild",
    allergens: ["Gluten"]
  },

  // Shop 2: Golden Grain Bakery
  {
    id: "prod_201",
    shopId: "shop_2",
    name: "Herbed Garlic Butter Sourdough",
    description: "Our signature 36-hour slow fermented wild yeast sourdough bread, generously loaded with roasted garlic and fine fresh herbs.",
    category: "Breads",
    image: "https://images.unsplash.com/photo-1549931319-a545dcf3bc73?w=500&auto=format&fit=crop&q=70",
    basePrice: 160,
    discount: 0,
    finalPrice: 160,
    availableQuantity: 20,
    unit: "500g loaf",
    isAvailable: true,
    isVeg: true,
    spiceLevel: "none",
    allergens: ["Gluten", "Dairy"]
  },
  {
    id: "prod_202",
    shopId: "shop_2",
    name: "Flaky French Butter Croissant",
    description: "Crispy layers of rich AOP Normandy laminated butter dough. Baked fresh every single morning.",
    category: "Pastries",
    image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=500&auto=format&fit=crop&q=70",
    basePrice: 95,
    discount: 15,
    finalPrice: 80.75,
    availableQuantity: 30,
    unit: "Piece",
    isAvailable: true,
    isVeg: true,
    spiceLevel: "none",
    allergens: ["Gluten", "Dairy", "Egg"]
  },
  {
    id: "prod_203",
    shopId: "shop_2",
    name: "Blueberry Mascarpone Gateau Slice",
    description: "Elegant sponge layered with fresh wild blueberry compote and silky whipped Italian mascarpone cream.",
    category: "Desserts",
    image: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=500&auto=format&fit=crop&q=70",
    basePrice: 190,
    discount: 0,
    finalPrice: 190,
    availableQuantity: 12,
    unit: "Slice",
    isAvailable: true,
    isVeg: true,
    spiceLevel: "none",
    allergens: ["Dairy", "Gluten"]
  },

  // Shop 3: Chennai Spice Deli
  {
    id: "prod_301",
    shopId: "shop_3",
    name: "Thalassery Chicken Biryani",
    description: "Traditional thin-grained Kaima rice biryani layered with spiced chicken, caramelized shallots, cashews, and raisins.",
    category: "Main Course",
    image: "https://images.unsplash.com/photo-1633945274405-b6c8069047b0?w=500&auto=format&fit=crop&q=70",
    basePrice: 290,
    discount: 10,
    finalPrice: 261,
    availableQuantity: 40,
    unit: "750ml Box (Serves 1-2)",
    isAvailable: true,
    isVeg: false,
    spiceLevel: "medium",
    allergens: ["Dairy", "Nuts"]
  },
  {
    id: "prod_302",
    shopId: "shop_3",
    name: "Paneer Butter Masala Combo",
    description: "Velvety butter tomato gravy with soft cottage cheese cubes, served alongside 2 flaky Malabar Parottas.",
    category: "Combos",
    image: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=500&auto=format&fit=crop&q=70",
    basePrice: 220,
    discount: 0,
    finalPrice: 220,
    availableQuantity: 25,
    unit: "Meal set",
    isAvailable: true,
    isVeg: true,
    spiceLevel: "mild",
    allergens: ["Dairy", "Gluten"]
  },
  {
    id: "prod_303",
    shopId: "shop_3",
    name: "Hand-Stuffed Potato Samosa Platter",
    description: "Crispy triangular pastry shells loaded with spiced cumin potatoes and green peas, served with sweet tamarind chutney.",
    category: "Snacks",
    image: "https://images.unsplash.com/photo-1601050690597-df056fb4ce78?w=500&auto=format&fit=crop&q=70",
    basePrice: 70,
    discount: 0,
    finalPrice: 70,
    availableQuantity: 50,
    unit: "3 pieces",
    isAvailable: true,
    isVeg: true,
    spiceLevel: "mild",
    allergens: ["Gluten"]
  },

  // Shop 4: The Green Bowl
  {
    id: "prod_401",
    shopId: "shop_4",
    name: "Avocado Caesar Wellness Bowl",
    description: "Crisp hand-picked organic romaine, sliced Hass avocado, almond-parmesan dust, loaded with fresh probiotic herb Caesar dressing.",
    category: "Salads",
    image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&auto=format&fit=crop&q=70",
    basePrice: 210,
    discount: 5,
    finalPrice: 199.5,
    availableQuantity: 15,
    unit: "350g bowl",
    isAvailable: true,
    isVeg: true,
    spiceLevel: "none",
    allergens: ["Nuts", "Dairy"]
  },
  {
    id: "prod_402",
    shopId: "shop_4",
    name: "Cold-Pressed Citrus Detox Cleanse",
    description: "Pure juice of organic local oranges, turmeric root, ginger, lemons, and a touch of raw forest honey.",
    category: "Cold Juices",
    image: "https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?w=500&auto=format&fit=crop&q=70",
    basePrice: 130,
    discount: 0,
    finalPrice: 130,
    availableQuantity: 30,
    unit: "300ml glass bottle",
    isAvailable: true,
    isVeg: true,
    spiceLevel: "mild",
    allergens: []
  }
];

let orders: Order[] = [
  {
    id: "ord_1001",
    customerId: "user_customer",
    customerName: "Mageswara Babu",
    customerPhone: "+91 98765 43210",
    shopId: "shop_3",
    shopName: "Chennai Spice Deli",
    shopAddress: "7 Kasturibai Nagar 1st Street, Chennai",
    items: [
      {
        productId: "prod_301",
        productName: "Thalassery Chicken Biryani",
        quantity: 2,
        basePrice: 290,
        discount: 10,
        finalPrice: 261
      },
      {
        productId: "prod_303",
        productName: "Hand-Stuffed Potato Samosa Platter",
        quantity: 1,
        basePrice: 70,
        discount: 0,
        finalPrice: 70
      }
    ],
    subtotal: 592,
    tax: 0,
    discount: 50, // Applied mock discount
    deliveryFee: 0,
    serviceFee: 15,
    total: 557,
    paymentMethod: "PAY_AT_SHOP",
    paymentStatus: "PENDING",
    orderStatus: "READY", // Set to READY to let customer see the pickup animation out of the box!
    fulfillmentType: "PICKUP",
    pickupTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    notes: "Please pack extra sweet tamarind chutney",
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString()
  }
];

let coupons: Coupon[] = [
  {
    id: "coup_1",
    code: "BITEZ20",
    description: "Get 20% off on premium neighborhood food orders above ₹250",
    discountType: "PERCENTAGE",
    discountValue: 20,
    maxDiscount: 100,
    minOrderValue: 250,
    isActive: true,
    usageCount: 145
  },
  {
    id: "coup_2",
    code: "FLAT100",
    description: "Flat ₹100 discount on cart value greater than ₹500",
    discountType: "FLAT",
    discountValue: 100,
    minOrderValue: 500,
    isActive: true,
    usageCount: 84
  },
  {
    id: "coup_3",
    code: "FREEFEES",
    description: "Saves ₹20 on processing and service fees",
    discountType: "FLAT",
    discountValue: 20,
    minOrderValue: 100,
    isActive: true,
    usageCount: 33
  }
];

let reviews: Review[] = [
  {
    id: "rev_1",
    shopId: "shop_3",
    customerId: "user_customer",
    customerName: "Mageswara Babu",
    rating: 5,
    reviewText: "The Thalassery Biryani is pure class. Perfect blend of thin Kaima rice and extremely juicy meat. The scheduled pickup was ready right on time!",
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    isVerifiedPurchase: true
  },
  {
    id: "rev_2",
    shopId: "shop_2",
    customerId: "user_customer",
    customerName: "Mageswara Babu",
    rating: 4,
    reviewText: "The fresh butter croissants are incredibly flaky. Very authentic texture. Garlic sourdough is a bit heavy on salt but delicious toasted.",
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    isVerifiedPurchase: true
  }
];

let auditLogs: AuditLog[] = [
  {
    id: "log_1",
    userId: "user_admin",
    userName: "Super Admin",
    action: "SYSTEM_BOOT",
    resourceType: "FEATURE_FLAG",
    resourceId: "system",
    timestamp: new Date().toISOString(),
    severity: "INFO"
  }
];

// Helper to push audit logs
function addAuditLog(userId: string, action: string, resourceType: any, resourceId: string, severity: 'INFO' | 'WARNING' | 'ERROR' = 'INFO') {
  const user = users.find(u => u.uid === userId);
  const userName = user ? user.name : "System";
  const log: AuditLog = {
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    userId,
    userName,
    action,
    resourceType,
    resourceId,
    timestamp: new Date().toISOString(),
    severity
  };
  auditLogs.unshift(log);
}

// Preseed system boot audit
addAuditLog("user_admin", "System Initialized & Pre-seeded Local Datastore", "FEATURE_FLAG", "all_flags", "INFO");

// ==========================================
// REST API ENDPOINTS
// ==========================================

// Config & Feature flags
app.get("/api/config/featureFlags", (req, res) => {
  res.json(featureFlags);
});

app.post("/api/config/featureFlags", (req, res) => {
  const updatedFlags = req.body as Partial<FeatureFlags>;
  featureFlags = { ...featureFlags, ...updatedFlags };
  
  // Log changes
  Object.keys(updatedFlags).forEach(key => {
    const val = (updatedFlags as any)[key];
    addAuditLog(activeUserId, `Toggled feature flag: ${key} = ${val}`, "FEATURE_FLAG", key, "INFO");
  });

  res.json({ success: true, featureFlags });
});

// Authentication / Current Active User
app.get("/api/users/me", (req, res) => {
  const user = users.find(u => u.uid === activeUserId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  res.json(user);
});

app.post("/api/users/me", (req, res) => {
  const { userId } = req.body;
  const targetUser = users.find(u => u.uid === userId);
  if (targetUser) {
    activeUserId = userId;
    addAuditLog(activeUserId, `Switched active role profile to ${targetUser.role}`, "FEATURE_FLAG", userId, "INFO");
    return res.json(targetUser);
  }
  res.status(400).json({ error: "Invalid User ID" });
});

// User Profile update
app.put("/api/users/me", (req, res) => {
  const updates = req.body as Partial<User>;
  const index = users.findIndex(u => u.uid === activeUserId);
  if (index !== -1) {
    users[index] = { ...users[index], ...updates };
    addAuditLog(activeUserId, "Updated user profile details", "FEATURE_FLAG", activeUserId, "INFO");
    return res.json(users[index]);
  }
  res.status(404).json({ error: "User not found" });
});

// Add wallet funds
app.post("/api/users/wallet/add", (req, res) => {
  const { amount } = req.body;
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Invalid amount" });
  }
  
  const userIndex = users.findIndex(u => u.uid === activeUserId);
  if (userIndex !== -1) {
    users[userIndex].walletBalance += Number(amount);
    addAuditLog(activeUserId, `Funded wallet with +₹${amount}`, "FEATURE_FLAG", activeUserId, "INFO");
    return res.json({ success: true, walletBalance: users[userIndex].walletBalance });
  }
  res.status(404).json({ error: "User not found" });
});

// Shops Endpoints
app.get("/api/shops", (req, res) => {
  // If MULTI_CITY flag is off, default to Chennai city shops
  // Wait, if it is on, we let customer see both, or filter by city
  const { city, category } = req.query;
  let filteredShops = [...shops];

  // Only show approved shops for customers, or let owners/admins see all
  const activeUser = users.find(u => u.uid === activeUserId);
  if (activeUser && activeUser.role === "CUSTOMER") {
    filteredShops = filteredShops.filter(s => s.isApproved);
  }

  if (city) {
    filteredShops = filteredShops.filter(s => s.address.city.toLowerCase() === (city as string).toLowerCase());
  }
  if (category && category !== "all") {
    filteredShops = filteredShops.filter(s => s.category === category);
  }

  res.json(filteredShops);
});

// Create/Register shop
app.post("/api/shops", (req, res) => {
  const { name, description, category, street, city, pincode, phone, email } = req.body;
  
  const newShop: Shop = {
    id: `shop_${Date.now()}`,
    name,
    description,
    ownerId: activeUserId,
    address: {
      street,
      city,
      state: "Tamil Nadu",
      pincode,
      latitude: 13.0 + Math.random() * 0.05,
      longitude: 80.2 + Math.random() * 0.05
    },
    phone,
    email,
    avatar: category === "meat" ? "🥩" : category === "bakery" ? "🥖" : category === "deli" ? "🍲" : "🥗",
    banner: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=70",
    category,
    isApproved: false, // Default pending admin approval!
    isActive: true,
    rating: 0,
    reviewCount: 0,
    operatingHours: {
      weekday: { open: "08:00", close: "21:00" },
      weekend: { open: "08:00", close: "22:00" }
    },
    totalOrders: 0,
    createdAt: new Date().toISOString()
  };

  shops.push(newShop);
  addAuditLog(activeUserId, `Registered a new shop pending approval: ${name}`, "SHOP", newShop.id, "WARNING");
  res.json({ success: true, shop: newShop });
});

// Approve/Reject shop
app.put("/api/shops/:id/approval", (req, res) => {
  const { id } = req.params;
  const { isApproved } = req.body;
  
  const shopIndex = shops.findIndex(s => s.id === id);
  if (shopIndex !== -1) {
    shops[shopIndex].isApproved = isApproved;
    const action = isApproved ? "Approved shop" : "Rejected/Suspended shop";
    addAuditLog(activeUserId, `${action}: ${shops[shopIndex].name}`, "SHOP", id, isApproved ? "INFO" : "WARNING");
    return res.json({ success: true, shop: shops[shopIndex] });
  }
  res.status(404).json({ error: "Shop not found" });
});

// Toggle shop active state / holiday mode
app.put("/api/shops/:id/status", (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;
  
  const shopIndex = shops.findIndex(s => s.id === id);
  if (shopIndex !== -1) {
    shops[shopIndex].isActive = isActive;
    addAuditLog(activeUserId, `Toggled shop visibility status: ${isActive ? 'Active' : 'Holiday Mode'} for ${shops[shopIndex].name}`, "SHOP", id, "INFO");
    return res.json({ success: true, shop: shops[shopIndex] });
  }
  res.status(404).json({ error: "Shop not found" });
});

// Products Endpoints
app.get("/api/shops/:shopId/products", (req, res) => {
  const { shopId } = req.params;
  const shopProducts = products.filter(p => p.shopId === shopId);
  res.json(shopProducts);
});

// Create product
app.post("/api/shops/:shopId/products", (req, res) => {
  const { shopId } = req.params;
  const { name, description, category, basePrice, discount, unit, isVeg, spiceLevel } = req.body;
  
  const price = Number(basePrice);
  const disc = Number(discount || 0);
  const finalPrice = price - (price * (disc / 100));

  const newProduct: Product = {
    id: `prod_${Date.now()}`,
    shopId,
    name,
    description,
    category,
    image: category === "Curries" || category === "Main Course"
      ? "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&auto=format&fit=crop&q=70"
      : "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&auto=format&fit=crop&q=70",
    basePrice: price,
    discount: disc,
    finalPrice,
    availableQuantity: 25,
    unit,
    isAvailable: true,
    isVeg: !!isVeg,
    spiceLevel: spiceLevel || "none",
    allergens: []
  };

  products.push(newProduct);
  addAuditLog(activeUserId, `Created new product ${name} under shop ${shopId}`, "PRODUCT", newProduct.id, "INFO");
  res.json({ success: true, product: newProduct });
});

// Edit product
app.put("/api/shops/:shopId/products/:id", (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const index = products.findIndex(p => p.id === id);
  if (index !== -1) {
    const original = products[index];
    const basePrice = updates.basePrice !== undefined ? Number(updates.basePrice) : original.basePrice;
    const discount = updates.discount !== undefined ? Number(updates.discount) : original.discount;
    const finalPrice = basePrice - (basePrice * (discount / 100));

    products[index] = { 
      ...original, 
      ...updates, 
      basePrice, 
      discount, 
      finalPrice 
    };

    addAuditLog(activeUserId, `Modified product details for ${products[index].name}`, "PRODUCT", id, "INFO");
    return res.json({ success: true, product: products[index] });
  }
  res.status(404).json({ error: "Product not found" });
});

// Delete product
app.delete("/api/shops/:shopId/products/:id", (req, res) => {
  const { id } = req.params;
  const index = products.findIndex(p => p.id === id);
  if (index !== -1) {
    const pName = products[index].name;
    products.splice(index, 1);
    addAuditLog(activeUserId, `Archived and deleted product: ${pName}`, "PRODUCT", id, "WARNING");
    return res.json({ success: true });
  }
  res.status(404).json({ error: "Product not found" });
});

// Coupons validations
app.post("/api/coupons/validate", (req, res) => {
  const { code, cartAmount } = req.body;
  if (!code) {
    return res.status(400).json({ error: "Missing coupon code" });
  }

  const coupon = coupons.find(c => c.code.toUpperCase() === code.trim().toUpperCase() && c.isActive);
  if (!coupon) {
    return res.status(404).json({ error: "Invalid or expired coupon code" });
  }

  if (cartAmount < coupon.minOrderValue) {
    return res.status(400).json({ error: `Minimum order value for ${code} is ₹${coupon.minOrderValue}` });
  }

  let discountAmount = 0;
  if (coupon.discountType === "PERCENTAGE") {
    discountAmount = (cartAmount * coupon.discountValue) / 100;
    if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
      discountAmount = coupon.maxDiscount;
    }
  } else {
    discountAmount = coupon.discountValue;
  }

  res.json({ 
    success: true, 
    couponId: coupon.id,
    discountAmount: Math.round(discountAmount), 
    description: coupon.description 
  });
});

// Manage Coupons (Admin feature)
app.post("/api/coupons", (req, res) => {
  const { code, description, discountType, discountValue, minOrderValue } = req.body;
  const newCoupon: Coupon = {
    id: `coup_${Date.now()}`,
    code: code.toUpperCase(),
    description,
    discountType,
    discountValue: Number(discountValue),
    minOrderValue: Number(minOrderValue),
    isActive: true,
    usageCount: 0
  };
  coupons.push(newCoupon);
  addAuditLog(activeUserId, `Configured new coupon promotional offer: ${newCoupon.code}`, "COUPON", newCoupon.id, "INFO");
  res.json({ success: true, coupon: newCoupon });
});

// Order Placements
app.post("/api/orders", (req, res) => {
  const { 
    shopId, 
    items, 
    subtotal, 
    tax, 
    discount, 
    deliveryFee, 
    serviceFee, 
    total, 
    paymentMethod,
    fulfillmentType,
    pickupTime,
    deliveryAddress,
    notes,
    appliedCouponId
  } = req.body;

  const shop = shops.find(s => s.id === shopId);
  if (!shop) {
    return res.status(404).json({ error: "Shop not found" });
  }

  const customer = users.find(u => u.uid === activeUserId);
  if (!customer) {
    return res.status(404).json({ error: "Customer profiles not found" });
  }

  // Deduct from wallet if using wallet payment
  if (paymentMethod === "WALLET") {
    if (!featureFlags.WALLET) {
      return res.status(400).json({ error: "Wallet payments are currently disabled." });
    }
    if (customer.walletBalance < total) {
      return res.status(400).json({ error: `Insufficient wallet balance. You need ₹${total - customer.walletBalance} more.` });
    }
    customer.walletBalance -= total;
  }

  // Add loyalty points if program is active
  let earnedPoints = 0;
  if (featureFlags.LOYALTY_POINTS) {
    earnedPoints = Math.floor(subtotal * 0.1); // 10% cash back in points
    customer.loyaltyPoints += earnedPoints;
  }

  // Process coupon increment
  if (appliedCouponId) {
    const couponIndex = coupons.findIndex(c => c.id === appliedCouponId);
    if (couponIndex !== -1) {
      coupons[couponIndex].usageCount += 1;
    }
  }

  const newOrder: Order = {
    id: `ord_${Date.now()}`,
    customerId: activeUserId,
    customerName: customer.name,
    customerPhone: customer.phone,
    shopId,
    shopName: shop.name,
    shopAddress: `${shop.address.street}, ${shop.address.city}`,
    items: items as OrderItem[],
    subtotal,
    tax: Number(tax || 0),
    discount: Number(discount || 0),
    deliveryFee: Number(deliveryFee || 0),
    serviceFee: Number(serviceFee || 15),
    total,
    paymentMethod,
    paymentStatus: paymentMethod === "ONLINE_PAYMENT" || paymentMethod === "WALLET" ? "COMPLETED" : "PENDING",
    orderStatus: "PLACED",
    fulfillmentType,
    pickupTime: pickupTime || new Date(Date.now() + 45 * 60 * 1000).toISOString(),
    deliveryAddress,
    notes,
    appliedCouponId,
    appliedWalletAmount: paymentMethod === "WALLET" ? total : 0,
    earnedPoints: earnedPoints > 0 ? earnedPoints : undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  orders.unshift(newOrder);
  shop.totalOrders += 1;
  
  addAuditLog(activeUserId, `Placed new order ${newOrder.id} with ${shop.name} total: ₹${total}`, "ORDER", newOrder.id, "INFO");
  res.json({ success: true, order: newOrder });
});

// Update order status
app.put("/api/orders/:id/status", (req, res) => {
  const { id } = req.params;
  const { orderStatus, paymentStatus } = req.body;

  const index = orders.findIndex(o => o.id === id);
  if (index !== -1) {
    const originalStatus = orders[index].orderStatus;
    orders[index].orderStatus = orderStatus as OrderStatus;
    orders[index].updatedAt = new Date().toISOString();
    
    if (paymentStatus) {
      orders[index].paymentStatus = paymentStatus as PaymentStatus;
    }

    if (orderStatus === "PICKED_UP" || orderStatus === "DELIVERED") {
      orders[index].actualPickupTime = new Date().toISOString();
    }

    addAuditLog(activeUserId, `Progressed order ${id} status from ${originalStatus} ➜ ${orderStatus}`, "ORDER", id, "INFO");
    return res.json({ success: true, order: orders[index] });
  }
  res.status(404).json({ error: "Order not found" });
});

// Submit Shop/Product review
app.post("/api/orders/:id/rate", (req, res) => {
  const { id } = req.params;
  const { rating, reviewText } = req.body;

  const order = orders.find(o => o.id === id);
  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }

  const customer = users.find(u => u.uid === activeUserId);
  const newReview: Review = {
    id: `rev_${Date.now()}`,
    shopId: order.shopId,
    customerId: activeUserId,
    customerName: customer ? customer.name : "Mageswara Babu",
    rating: Number(rating),
    reviewText,
    createdAt: new Date().toISOString(),
    isVerifiedPurchase: true
  };

  reviews.unshift(newReview);

  // Recalculate shop rating average
  const shopReviews = reviews.filter(r => r.shopId === order.shopId);
  const shop = shops.find(s => s.id === order.shopId);
  if (shop && shopReviews.length > 0) {
    const sum = shopReviews.reduce((acc, r) => acc + r.rating, 0);
    shop.rating = Number((sum / shopReviews.length).toFixed(1));
    shop.reviewCount = shopReviews.length;
  }

  addAuditLog(activeUserId, `Submitted review rating: ${rating}★ for ${order.shopName}`, "ORDER", id, "INFO");
  res.json({ success: true, review: newReview });
});

// Get reviews for a shop
app.get("/api/shops/:shopId/reviews", (req, res) => {
  const { shopId } = req.params;
  const shopReviews = reviews.filter(r => r.shopId === shopId);
  res.json(shopReviews);
});

// Get orders list
app.get("/api/orders", (req, res) => {
  const activeUser = users.find(u => u.uid === activeUserId);
  if (!activeUser) {
    return res.json([]);
  }

  if (activeUser.role === "CUSTOMER") {
    // Only return user's orders
    const userOrders = orders.filter(o => o.customerId === activeUserId);
    return res.json(userOrders);
  } else if (activeUser.role === "SHOP_OWNER") {
    // Return all orders belonging to shops owned by this user
    const ownerShops = shops.filter(s => s.ownerId === activeUserId).map(s => s.id);
    const shopOrders = orders.filter(o => ownerShops.includes(o.shopId));
    return res.json(shopOrders);
  } else if (activeUser.role === "ADMIN") {
    // Admins see all orders
    return res.json(orders);
  }

  res.json([]);
});

// Audit Logs
app.get("/api/auditLogs", (req, res) => {
  res.json(auditLogs);
});

// ==========================================
// GEMINI API POWERED PAIRING RECOMMENDATIONS
// ==========================================
app.post("/api/gemini/recommend", async (req, res) => {
  const { shopId, cartItems } = req.body;
  if (!shopId || !cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
    return res.json([]);
  }

  const shop = shops.find(s => s.id === shopId);
  if (!shop) {
    return res.status(404).json({ error: "Shop not found" });
  }

  // Get available products from this shop that are NOT in the cart
  const cartProductIds = cartItems.map((item: any) => item.productId);
  const shopMenuProducts = products.filter(p => p.shopId === shopId && !cartProductIds.includes(p.id) && p.isAvailable);

  if (shopMenuProducts.length === 0) {
    return res.json([]);
  }

  const cartItemsList = cartItems.map((i: any) => `- ${i.productName} (Qty: ${i.quantity})`).join("\n");

  // If AI recommendations flag is off or client is not initialized, use fallback procedural engine
  if (!featureFlags.AI_RECOMMENDATIONS || !ai) {
    // Backup procedural engine (very smart local heuristics!)
    const recommendations = [];
    // Just find up to 2 items from the menu products
    const sampleProducts = shopMenuProducts.slice(0, 2);
    for (const prod of sampleProducts) {
      let reason = "An excellent side to elevate your meal's flavors.";
      if (prod.category.toLowerCase().includes("juice") || prod.name.toLowerCase().includes("drink")) {
        reason = "A refreshing local thirst quencher to complement your warm meal.";
      } else if (prod.category.toLowerCase().includes("dessert") || prod.name.toLowerCase().includes("cake")) {
        reason = "The absolute perfect sweet ending to balance the savory spices.";
      } else if (prod.category.toLowerCase().includes("bread") || prod.name.toLowerCase().includes("sourdough") || prod.name.toLowerCase().includes("parotta")) {
        reason = "An amazing carb side to soak up all the delicious, flavorful gravy.";
      }
      recommendations.push({
        productId: prod.id,
        reason
      });
    }
    return res.json(recommendations);
  }

  // Use real Gemini API
  try {
    const prompt = `You are GoBitez AI, an exceptional, highly knowledgeable hyper-local culinary assistant.
We have a customer placing an order at the shop "${shop.name}".
The customer currently has these items in their shopping cart:
${cartItemsList}

Here is the complete menu of "${shop.name}" (available items to recommend):
${JSON.stringify(shopMenuProducts.map(p => ({ id: p.id, name: p.name, category: p.category, desc: p.description })))}

Select up to 2 items from the menu that would make perfect culinary pairings for the cart items. For each recommendation, provide an incredibly appetizing, mouth-watering explanation (maximum one sentence) detailing why this pairing is highly recommended.

Respond strictly with a JSON array of objects of this structure:
[
  {
    "productId": "id of the menu item, matching exactly",
    "reason": "Mouth-watering, 1-sentence pairing reasoning"
  }
]`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        systemInstruction: "You are an expert chef and food pairing master. You write very short, appetizing, professional pairing recommendations in JSON.",
        temperature: 0.7
      }
    });

    const cleanText = response.text?.trim() || "[]";
    const recommendedPairs = JSON.parse(cleanText);
    
    // Safety check: ensure recommended products exist and belong to this shop
    const validatedRecs = recommendedPairs.filter((rec: any) => {
      return shopMenuProducts.some(p => p.id === rec.productId);
    });

    res.json(validatedRecs);
  } catch (err) {
    console.error("Gemini food recommendations error, falling back:", err);
    // Graceful fallback to procedural recommendations so the app never fails!
    const recommendations = shopMenuProducts.slice(0, 2).map(prod => ({
      productId: prod.id,
      reason: "This would make a spectacular pairing side-dish to complement your delicious selection!"
    }));
    res.json(recommendations);
  }
});


// ==========================================
// VITE OR STATIC BUILD MIDDLEWARE
// ==========================================
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production assets from /dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GoBitez Multi-role Platform running at http://0.0.0.0:${PORT}`);
  });
}

start();
