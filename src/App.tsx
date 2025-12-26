// @ts-nocheck
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChefHat, Plus, Dog, Cat, User, ArrowRight, Check, ShieldCheck,
  AlertCircle, Utensils, Calendar, Leaf, ShoppingBag, X, Trash2, Edit2, Heart,
  Search, Minus, AlertTriangle, Share2, RefreshCw, Eye, Wallet,
  Home, Users, ArrowLeft, Loader2, Snowflake, Scale, Stethoscope, Sparkles,
  Settings, Save, FolderPlus, FolderOpen, Bell, Activity, Key, ChevronRight, Clock,
  Baby, Repeat
} from 'lucide-react';

/**
 * OneTable V6.21.1 (JSON Robustness)
 * 修復重點：
 * 1. [Critical Fix] 增加 JSON 清理邏輯，自動移除 Gemini 容易產生的 Trailing Commas (結尾逗號)，解決 SyntaxError。
 * 2. [Optimization] 將 API 重試次數調整為 3 次，加快 Error Fallback 速度。
 * 3. [Prompt] 強制 AI 檢查 JSON 格式規範。
 */

// --- [0. 通用元件] ---

const Toast = ({ message, type, onClose }: { message: string, type: 'success' | 'error' | 'info', onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColors = {
    success: 'bg-green-500',
    error: 'bg-red-500',
    info: 'bg-[#3E3C3A]'
  };

  return (
    <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[300] ${bgColors[type]} text-white px-6 py-3 rounded-full shadow-lg flex items-center gap-2 animate-fade-in-down`}>
      {type === 'success' && <Check size={16} />}
      {type === 'error' && <AlertTriangle size={16} />}
      {type === 'info' && <Bell size={16} />}
      <span className="text-sm font-bold">{message}</span>
    </div>
  );
};

// --- [1. 核心結構定義] ---

interface PetProfile {
  shareable: boolean;
  safetyLevel: 'safe' | 'caution' | 'forbidden';
  instruction: string;
  nutritionNote?: string;
}

interface Nutrition {
  calories: number;
  protein: string;
  tags: string[];
}

interface Ingredient {
  name: string;
  amount: number;
  unit: string;
}

interface Dish {
  id: string;
  name: string;
  style: string;
  description: string;
  ingredients: Ingredient[];
  steps: string[];
  nutrition: Nutrition;
  petSuitability: PetProfile;
  healthTips?: Record<string, string>;
  contraindications?: string[];
  tasteProfile?: 'heavy' | 'light' | 'neutral';
  type: 'breakfast' | 'main' | 'side';
}

interface WeeklyPlanDay {
  day: number;
  style: string;
  meals: MealGroup[];
  aiStrategyNote?: string;
}

interface MealGroup {
  type: string;
  dishes: Dish[];
}

interface Project {
  id: string;
  name: string;
  icon: React.ReactNode;
  settings: GenerationSettings;
  weeklyPlan: WeeklyPlanDay[];
  createdAt: number;
  safetyReport?: { reason: string; count: number; examples: string[] }[];
}

interface GenerationSettings {
  days: number;
  mealsPerDay: string[];
  dishesPerMeal: number;
  dietGoal: string;
  styleWeights: { [key: string]: number }; 
  selectedProfiles: number[];
  fridgeIngredients?: string[];
}

// --- [2. 靜態資料與 MOCK DB] ---

const HEALTH_TAGS: Record<string, string[]> = {
  human: ["減脂中", "增肌中", "孕期/哺乳", "生理期", "素食"],
  child: ["挑食", "需要長高", "不愛蔬菜", "食慾不佳"],
  senior: ["三高/心血管", "糖尿病", "腎臟病", "痛風", "牙口不好/軟食"],
  dog: ["體重控制", "腸胃敏感", "皮膚敏感", "關節保養", "老犬照護"],
  cat: ["體重控制", "泌尿道保養", "化毛需求", "挑嘴", "老貓照護"]
};

const CHILD_AGE_OPTS = ["1-3歲(幼兒)", "4-6歲(學齡前)", "7-12歲(學齡)"];
const DIET_PREFS = ["不吃香菜", "不吃蔥蒜", "不吃苦瓜", "不吃紅蘿蔔", "全素", "蛋奶素", "不吃牛", "不吃豬", "不吃生食"];
const COMMON_ALLERGENS = ["蝦/蟹", "花生", "堅果", "牛奶", "雞蛋", "大豆", "芒果", "奇異果"];
const TYPE_LABELS: Record<string, string> = { human: '成人', child: '兒童', senior: '長輩', dog: '狗狗', cat: '貓咪' };
const MARKET_DEALS = ["雞胸肉", "高麗菜", "鴻喜菇", "牛番茄", "全聯鮭魚切片", "牛肋條", "南瓜", "板豆腐"];

const getIcon = (type: string) => {
  switch (type) {
    case 'dog': return <Dog size={24} />;
    case 'cat': return <Cat size={24} />;
    case 'child': return <Baby size={24} />;
    case 'senior': return <User size={24} />;
    default: return <User size={24} />;
  }
};

// [MOCK DB] 40 Detailed Dishes
const MOCK_DB: Dish[] = [
    // --- Breakfast (8) ---
    { id: "b1", name: "南瓜燕麥優格碗", style: "西式", type: "breakfast", description: "富含纖維，腸胃友善。", ingredients: [{name:"燕麥", amount:50, unit:"g"}, {name:"希臘優格", amount:100, unit:"g"}, {name:"南瓜泥", amount:50, unit:"g"}], steps: ["1. 將燕麥以熱水泡軟放涼。", "2. 南瓜蒸熟壓成泥。", "3. 碗中鋪上燕麥底。", "4. 倒入希臘優格。", "5. 放上南瓜泥與少許堅果點綴。"], nutrition: {calories: 320, protein: "12g", tags: ["高纖"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "全食材可食。", nutritionNote: "南瓜助消化。"}, tasteProfile: 'light' },
    { id: "b2", name: "菠菜起司烘蛋", style: "西式", type: "breakfast", description: "滑嫩口感。", ingredients: [{name:"雞蛋", amount:2, unit:"顆"}, {name:"菠菜", amount:50, unit:"g"}, {name:"起司片", amount:1, unit:"片"}], steps: ["1. 菠菜洗淨切段燙熟。", "2. 雞蛋打散加入少許牛奶。", "3. 熱鍋倒入蛋液。", "4. 半熟時鋪上菠菜與起司。", "5. 蓋鍋蓋悶至起司融化。"], nutrition: {calories: 350, protein: "18g", tags: ["高蛋白"]}, petSuitability: {shareable: true, safetyLevel: 'caution', instruction: "給寵物前請去除起司部分。", nutritionNote: "蛋黃含卵磷脂。"}, tasteProfile: 'neutral' },
    { id: "b3", name: "鮪魚玉米蛋餅", style: "中式", type: "breakfast", description: "台式經典。", ingredients: [{name:"蛋餅皮", amount:1, unit:"張"}, {name:"水煮鮪魚", amount:30, unit:"g"}, {name:"雞蛋", amount:1, unit:"顆"}], steps: ["1. 熱鍋不放油，乾烙蛋餅皮。", "2. 雞蛋打散加入鮪魚與玉米。", "3. 倒入鍋中煎至半熟。", "4. 蓋上餅皮翻面。", "5. 捲起切塊即可。"], nutrition: {calories: 420, protein: "20g", tags: ["經典"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "使用水煮鮪魚(無鹽)可分食。", nutritionNote: "鮪魚含Omega-3。"}, tasteProfile: 'neutral' },
    { id: "b4", name: "地瓜水煮蛋", style: "中式", type: "breakfast", description: "原型食物首選。", ingredients: [{name:"地瓜", amount:150, unit:"g"}, {name:"雞蛋", amount:1, unit:"顆"}], steps: ["1. 地瓜刷洗乾淨。", "2. 電鍋外鍋一杯水蒸熟地瓜。", "3. 雞蛋放入滾水煮7分鐘(溏心)。", "4. 撈起雞蛋泡冰水。", "5. 剝殼擺盤。"], nutrition: {calories: 280, protein: "7g", tags: ["減脂"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "去皮去殼直接給予。", nutritionNote: "優質碳水。"}, tasteProfile: 'light' },
    { id: "b5", name: "酪梨燻雞吐司", style: "西式", type: "breakfast", description: "優質油脂。", ingredients: [{name:"吐司", amount:2, unit:"片"}, {name:"酪梨", amount:0.5, unit:"顆"}, {name:"燻雞", amount:50, unit:"g"}], steps: ["1. 吐司烤至金黃。", "2. 酪梨去皮壓成泥。", "3. 均勻塗抹在吐司上。", "4. 鋪上燻雞肉片。", "5. 灑上少許黑胡椒。"], nutrition: {calories: 400, protein: "20g", tags: ["低GI"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "燻雞調味過重，不可給予。", nutritionNote: ""}, tasteProfile: 'heavy' },
    { id: "b6", name: "吻仔魚海帶芽粥", style: "中式", type: "breakfast", description: "補鈣首選。", ingredients: [{name:"白飯", amount:1, unit:"碗"}, {name:"吻仔魚", amount:20, unit:"g"}, {name:"海帶芽", amount:5, unit:"g"}], steps: ["1. 高湯煮滾放入白飯。", "2. 小火熬煮至米粒軟爛。", "3. 加入洗淨的吻仔魚。", "4. 放入海帶芽。", "5. 起鍋前打入蛋花。"], nutrition: {calories: 300, protein: "12g", tags: ["高鈣"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "不加鹽可少量給予。", nutritionNote: "補充鈣質。"}, tasteProfile: 'light' },
    { id: "b7", name: "花生醬香蕉捲", style: "西式", type: "breakfast", description: "快速能量。", ingredients: [{name:"全麥捲餅", amount:1, unit:"張"}, {name:"花生醬", amount:1, unit:"匙"}, {name:"香蕉", amount:1, unit:"根"}], steps: ["1. 捲餅稍微加熱。", "2. 塗上一層無糖花生醬。", "3. 放上整根香蕉。", "4. 捲緊後切段。", "5. 可搭配牛奶食用。"], nutrition: {calories: 380, protein: "10g", tags: ["能量"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "確認花生醬無木糖醇。", nutritionNote: "香蕉補充鉀。"}, tasteProfile: 'heavy' },
    { id: "b8", name: "饅頭夾蔥蛋", style: "中式", type: "breakfast", description: "古早味。", ingredients: [{name:"白饅頭", amount:1, unit:"顆"}, {name:"雞蛋", amount:1, unit:"顆"}, {name:"蔥花", amount:10, unit:"g"}], steps: ["1. 饅頭蒸熱。", "2. 蛋液加入蔥花與鹽。", "3. 熱油煎成蔥蛋。", "4. 饅頭從中間剖開。", "5. 夾入蔥蛋即可。"], nutrition: {calories: 350, protein: "10g", tags: ["傳統"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "含蔥，對貓狗有毒。", nutritionNote: ""}, tasteProfile: 'neutral' },

    // --- Main: Chinese (8) ---
    { id: "m_c1", name: "清蒸鱸魚", style: "中式", type: "main", description: "鮮甜海味，手術/孕期首選。", ingredients: [{name:"鱸魚排", amount:150, unit:"g"}, {name:"薑絲", amount:10, unit:"g"}, {name:"米酒", amount:10, unit:"ml"}], steps: ["1. 鱸魚洗淨擦乾。", "2. 盤底鋪薑絲，放上魚排。", "3. 淋上米酒去腥。", "4. 電鍋蒸10-12分鐘。", "5. 起鍋淋少許醬油。"], nutrition: {calories: 200, protein: "25g", tags: ["低脂","修復"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "蒸熟魚肉(無刺無醬)是極佳補品。", nutritionNote: "魚油護膚。"}, tasteProfile: 'light' },
    { id: "m_c2", name: "宮保雞丁", style: "中式", type: "main", description: "香辣下飯。", ingredients: [{name:"雞胸肉", amount:150, unit:"g"}, {name:"乾辣椒", amount:10, unit:"g"}, {name:"花生", amount:20, unit:"g"}], steps: ["1. 雞肉切丁醃製。", "2. 爆香乾辣椒與花椒。", "3. 大火快炒雞丁。", "4. 加入醬汁收乾。", "5. 起鍋前拌入花生。"], nutrition: {calories: 450, protein: "28g", tags: ["重口味"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "太辣且含調味，不可給予。", nutritionNote: ""}, tasteProfile: 'heavy', contraindications: ["三高/心血管", "腎臟病"] },
    { id: "m_c3", name: "麻婆豆腐", style: "中式", type: "main", description: "下飯神器。", ingredients: [{name:"板豆腐", amount:1, unit:"盒"}, {name:"豬絞肉", amount:50, unit:"g"}, {name:"豆瓣醬", amount:1, unit:"匙"}], steps: ["1. 豆腐切塊川燙去除豆腥味。", "2. 炒香絞肉與豆瓣醬。", "3. 加入高湯煮滾。", "4. 放入豆腐煨煮入味。", "5. 勾芡後灑上花椒粉。"], nutrition: {calories: 400, protein: "20g", tags: ["植物蛋白"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "辛辣且重鹹。", nutritionNote: ""}, tasteProfile: 'heavy', contraindications: ["腎臟病"] },
    { id: "m_c4", name: "蒜泥白肉", style: "中式", type: "main", description: "簡單美味。", ingredients: [{name:"五花肉", amount:150, unit:"g"}, {name:"蒜泥", amount:20, unit:"g"}, {name:"醬油膏", amount:10, unit:"ml"}], steps: ["1. 準備一鍋滾水，加入薑片。", "2. 整塊五花肉煮熟(約20分)。", "3. 撈起放涼切薄片。", "4. 調製蒜泥醬油膏。", "5. 淋在肉片上。"], nutrition: {calories: 500, protein: "18g", tags: ["家常"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "水煮肉片(去肥油)可給予。", nutritionNote: "優質蛋白。"}, tasteProfile: 'neutral' },
    { id: "m_c5", name: "絲瓜蛤蜊", style: "中式", type: "main", description: "清甜降火。", ingredients: [{name:"絲瓜", amount:1, unit:"條"}, {name:"蛤蜊", amount:200, unit:"g"}, {name:"薑絲", amount:10, unit:"g"}], steps: ["1. 蛤蜊吐沙，絲瓜去皮切塊。", "2. 熱鍋爆香薑絲。", "3. 放入絲瓜炒軟。", "4. 加入蛤蜊與少許水。", "5. 蓋蓋悶至蛤蜊全開。"], nutrition: {calories: 150, protein: "10g", tags: ["低卡"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "可給予煮軟的絲瓜(少量)。", nutritionNote: "補充水分。"}, tasteProfile: 'light' },
    { id: "m_c6", name: "洋蔥炒蛋", style: "中式", type: "main", description: "家常經典。", ingredients: [{name:"雞蛋", amount:3, unit:"顆"}, {name:"洋蔥", amount:1, unit:"顆"}], steps: ["1. 洋蔥切絲。", "2. 熱油炒軟洋蔥至透明。", "3. 倒入打散的蛋液。", "4. 快速翻炒至蛋熟。", "5. 加鹽調味即可。"], nutrition: {calories: 250, protein: "15g", tags: ["快速"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "洋蔥對貓狗有溶血性毒性。", nutritionNote: ""}, tasteProfile: 'neutral' },
    { id: "m_c7", name: "清燉牛肉湯", style: "中式", type: "main", description: "暖胃補氣。", ingredients: [{name:"牛腱", amount:200, unit:"g"}, {name:"白蘿蔔", amount:100, unit:"g"}, {name:"八角", amount:1, unit:"顆"}], steps: ["1. 牛肉切塊川燙。", "2. 蘿蔔切塊。", "3. 所有食材放入電鍋。", "4. 外鍋2杯水燉煮。", "5. 起鍋加鹽與蔥花。"], nutrition: {calories: 350, protein: "30g", tags: ["補鐵"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "取出未調味牛肉給予。", nutritionNote: "鐵質豐富。"}, tasteProfile: 'light' },
    { id: "m_c8", name: "三杯雞", style: "中式", type: "main", description: "香氣撲鼻。", ingredients: [{name:"雞腿肉", amount:200, unit:"g"}, {name:"九層塔", amount:20, unit:"g"}, {name:"麻油", amount:10, unit:"ml"}], steps: ["1. 麻油爆香薑片。", "2. 下雞肉煸炒至金黃。", "3. 加入醬油、米酒燒煮。", "4. 收汁後放入九層塔。", "5. 快速拌炒起鍋。"], nutrition: {calories: 480, protein: "25g", tags: ["經典"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "過油過鹹且含酒。", nutritionNote: ""}, tasteProfile: 'heavy', contraindications: ["三高/心血管"] },

    // --- Main: Western (8) ---
    { id: "m_w1", name: "舒肥雞胸佐時蔬", style: "西式", type: "main", description: "增肌減脂首選。", ingredients: [{name:"雞胸肉", amount:150, unit:"g"}, {name:"花椰菜", amount:100, unit:"g"}], steps: ["1. 雞胸肉撒鹽與香料醃製。", "2. 放入舒肥機62度烹煮1小時。", "3. 取出後將表面煎香。", "4. 花椰菜燙熟。", "5. 擺盤淋上橄欖油。"], nutrition: {calories: 300, protein: "30g", tags: ["健身"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "舒肥雞肉是完美的寵物鮮食。", nutritionNote: "高蛋白。"}, tasteProfile: 'light' },
    { id: "m_w2", name: "紅酒燉牛肉", style: "西式", type: "main", description: "週末大餐。", ingredients: [{name:"牛肋條", amount:200, unit:"g"}, {name:"紅酒", amount:100, unit:"ml"}, {name:"紅蘿蔔", amount:50, unit:"g"}], steps: ["1. 牛肉煎至表面焦黃。", "2. 炒香洋蔥與紅蘿蔔。", "3. 倒入紅酒與高湯。", "4. 小火燉煮1.5小時。", "5. 加入香料調味。"], nutrition: {calories: 550, protein: "28g", tags: ["派對"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "含酒精與洋蔥，不可給予。", nutritionNote: ""}, tasteProfile: 'heavy', contraindications: ["痛風"] },
    { id: "m_w3", name: "香煎鮭魚", style: "西式", type: "main", description: "豐富Omega-3。", ingredients: [{name:"鮭魚菲力", amount:150, unit:"g"}, {name:"檸檬", amount:0.5, unit:"顆"}, {name:"蘆筍", amount:50, unit:"g"}], steps: ["1. 鮭魚擦乾抹鹽。", "2. 熱鍋乾煎魚皮面至酥脆。", "3. 翻面煎熟。", "4. 蘆筍利用魚油煎熟。", "5. 擠上檸檬汁。"], nutrition: {calories: 400, protein: "25g", tags: ["護心"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "煎熟魚肉(去刺)對皮膚很好。", nutritionNote: "亮毛效果。"}, tasteProfile: 'light' },
    { id: "m_w4", name: "培根蛋奶義大利麵", style: "西式", type: "main", description: "濃郁奶香。", ingredients: [{name:"義大利麵", amount:100, unit:"g"}, {name:"培根", amount:50, unit:"g"}, {name:"鮮奶油", amount:50, unit:"ml"}], steps: ["1. 煮義大利麵。", "2. 炒香培根逼出油脂。", "3. 倒入鮮奶油煮滾。", "4. 放入麵條拌炒。", "5. 撒上起司粉。"], nutrition: {calories: 650, protein: "15g", tags: ["高熱量"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "培根加工品太鹹。", nutritionNote: ""}, tasteProfile: 'heavy', contraindications: ["三高/心血管"] },
    { id: "m_w5", name: "南瓜濃湯", style: "西式", type: "main", description: "營養滿分。", ingredients: [{name:"南瓜", amount:200, unit:"g"}, {name:"洋蔥", amount:0.5, unit:"顆"}, {name:"牛奶", amount:100, unit:"ml"}], steps: ["1. 南瓜蒸熟。", "2. 洋蔥炒軟。", "3. 將南瓜與洋蔥打成泥。", "4. 倒回鍋中加入牛奶煮熱。", "5. 加鹽調味。"], nutrition: {calories: 250, protein: "5g", tags: ["暖胃"]}, petSuitability: {shareable: false, safetyLevel: 'caution', instruction: "含洋蔥不可，若未加洋蔥可給。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "m_w6", name: "焗烤雞肉通心粉", style: "西式", type: "main", description: "小孩最愛。", ingredients: [{name:"通心粉", amount:80, unit:"g"}, {name:"雞胸肉", amount:100, unit:"g"}, {name:"乳酪絲", amount:50, unit:"g"}], steps: ["1. 通心粉煮熟。", "2. 雞肉炒熟加入白醬。", "3. 混合通心粉放入烤盤。", "4. 鋪滿乳酪絲。", "5. 烤箱200度烤10分鐘。"], nutrition: {calories: 500, protein: "25g", tags: ["補鈣"]}, petSuitability: {shareable: false, safetyLevel: 'caution', instruction: "太油膩且含奶，易腹瀉。", nutritionNote: ""}, tasteProfile: 'heavy' },
    { id: "m_w7", name: "希臘檸檬雞", style: "西式", type: "main", description: "清爽地中海風。", ingredients: [{name:"雞腿排", amount:150, unit:"g"}, {name:"檸檬", amount:1, unit:"顆"}, {name:"奧勒岡葉", amount:2, unit:"g"}], steps: ["1. 雞腿排用檸檬汁與香料醃製。", "2. 烤箱預熱200度。", "3. 放入雞腿烤25分鐘。", "4. 取出後淋上肉汁。", "5. 搭配烤蔬菜食用。"], nutrition: {calories: 380, protein: "22g", tags: ["異國"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "去除調味表皮後可給肉。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "m_w8", name: "漢堡排佐紅醬", style: "西式", type: "main", description: "多汁美味。", ingredients: [{name:"牛絞肉", amount:150, unit:"g"}, {name:"洋蔥末", amount:30, unit:"g"}, {name:"番茄糊", amount:50, unit:"g"}], steps: ["1. 絞肉混合洋蔥末摔打成型。", "2. 煎至兩面金黃。", "3. 加入番茄糊與水燉煮。", "4. 收汁後起鍋。", "5. 可搭配薯泥。"], nutrition: {calories: 500, protein: "25g", tags: ["肉食"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "漢堡排含洋蔥。", nutritionNote: ""}, tasteProfile: 'heavy' },

    // --- Main: Japanese (8) ---
    { id: "m_j1", name: "日式馬鈴薯燉肉", style: "日式", type: "main", description: "媽媽的味道。", ingredients: [{name:"豬肉片", amount:150, unit:"g"}, {name:"馬鈴薯", amount:1, unit:"顆"}, {name:"蒟蒻絲", amount:50, unit:"g"}], steps: ["1. 馬鈴薯與紅蘿蔔切塊。", "2. 炒香豬肉片。", "3. 放入蔬菜與蒟蒻絲。", "4. 加入高湯與醬油味醂。", "5. 燉煮至馬鈴薯鬆軟。"], nutrition: {calories: 450, protein: "18g", tags: ["家常"]}, petSuitability: {shareable: false, safetyLevel: 'caution', instruction: "醬汁過鹹，食材沖洗後可給少量。", nutritionNote: ""}, tasteProfile: 'neutral' },
    { id: "m_j2", name: "鹽烤鯖魚", style: "日式", type: "main", description: "居酒屋必點。", ingredients: [{name:"鯖魚片", amount:1, unit:"片"}, {name:"蘿蔔泥", amount:20, unit:"g"}, {name:"檸檬", amount:0.25, unit:"顆"}], steps: ["1. 鯖魚畫刀抹鹽靜置。", "2. 烤箱預熱220度。", "3. 烤15分鐘至表皮金黃。", "4. 搭配蘿蔔泥解膩。", "5. 擠上檸檬汁。"], nutrition: {calories: 350, protein: "20g", tags: ["好油"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "魚肉富含營養，注意去刺。", nutritionNote: "Omega-3豐富。"}, tasteProfile: 'neutral' },
    { id: "m_j3", name: "親子丼", style: "日式", type: "main", description: "滑嫩蛋液。", ingredients: [{name:"雞腿肉", amount:100, unit:"g"}, {name:"雞蛋", amount:2, unit:"顆"}, {name:"洋蔥", amount:0.5, unit:"顆"}], steps: ["1. 醬汁煮滾放入洋蔥絲。", "2. 放入雞腿肉煮熟。", "3. 淋上打散的蛋液。", "4. 蓋蓋悶至半熟。", "5. 倒在白飯上。"], nutrition: {calories: 550, protein: "25g", tags: ["蓋飯"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "含洋蔥且醬汁鹹。", nutritionNote: ""}, tasteProfile: 'heavy' },
    { id: "m_j4", name: "鮭魚茶泡飯", style: "日式", type: "main", description: "清爽宵夜。", ingredients: [{name:"煎鮭魚", amount:50, unit:"g"}, {name:"白飯", amount:1, unit:"碗"}, {name:"綠茶", amount:200, unit:"ml"}], steps: ["1. 鮭魚煎熟剝碎。", "2. 白飯鋪上鮭魚與海苔。", "3. 沖入熱綠茶或高湯。", "4. 加入少許芥末。", "5. 攪拌食用。"], nutrition: {calories: 300, protein: "12g", tags: ["低卡"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "未加芥末與調味湯前可給鮭魚飯。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "m_j5", name: "日式唐揚雞", style: "日式", type: "main", description: "酥脆多汁。", ingredients: [{name:"雞腿肉", amount:200, unit:"g"}, {name:"太白粉", amount:30, unit:"g"}], steps: ["1. 雞肉用醬油蒜泥醃製。", "2. 裹上太白粉反潮。", "3. 油溫170度炸熟。", "4. 拉高油溫搶酥。", "5. 瀝油擺盤。"], nutrition: {calories: 600, protein: "25g", tags: ["炸物"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "油炸且醃漬過，不可給予。", nutritionNote: ""}, tasteProfile: 'heavy', contraindications: ["減脂中", "三高/心血管"] },
    { id: "m_j6", name: "味噌湯", style: "日式", type: "side", description: "暖心湯品。", ingredients: [{name:"嫩豆腐", amount:0.5, unit:"盒"}, {name:"海帶芽", amount:5, unit:"g"}, {name:"味噌", amount:1, unit:"匙"}], steps: ["1. 水煮滾放入海帶芽。", "2. 放入豆腐丁。", "3. 關火溶解味噌。", "4. 撒上蔥花。", "5. 趁熱享用。"], nutrition: {calories: 80, protein: "6g", tags: ["發酵"]}, petSuitability: {shareable: false, safetyLevel: 'caution', instruction: "味噌高鈉，不可給予。", nutritionNote: ""}, tasteProfile: 'light', contraindications: ["腎臟病"] },
    { id: "m_j7", name: "日式咖哩飯", style: "日式", type: "main", description: "濃郁辛香。", ingredients: [{name:"咖哩塊", amount:1, unit:"塊"}, {name:"豬肉塊", amount:100, unit:"g"}, {name:"紅蘿蔔", amount:50, unit:"g"}], steps: ["1. 炒香洋蔥與肉塊。", "2. 加入紅蘿蔔與馬鈴薯。", "3. 加水燉煮至軟爛。", "4. 關火放入咖哩塊溶解。", "5. 開小火煮至濃稠。"], nutrition: {calories: 600, protein: "18g", tags: ["澱粉"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "辛香料與洋蔥對寵物有毒。", nutritionNote: ""}, tasteProfile: 'heavy' },
    { id: "m_j8", name: "壽喜燒牛肉", style: "日式", type: "main", description: "甘甜醬汁。", ingredients: [{name:"牛肉片", amount:150, unit:"g"}, {name:"大白菜", amount:100, unit:"g"}, {name:"板豆腐", amount:50, unit:"g"}], steps: ["1. 鍋中刷牛油炒香蔥段。", "2. 倒入壽喜燒醬汁。", "3. 放入白菜與豆腐煮軟。", "4. 涮入牛肉片。", "5. 沾生蛋液食用。"], nutrition: {calories: 500, protein: "22g", tags: ["鍋物"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "醬汁過鹹。", nutritionNote: ""}, tasteProfile: 'heavy', contraindications: ["腎臟病"] },
    
    // --- Sides (8) ---
    { id: "s1", name: "燙青菜", style: "中式", type: "side", description: "簡單健康。", ingredients: [{name:"當季青菜", amount:150, unit:"g"}, {name:"蒜頭", amount:2, unit:"瓣"}], steps: ["1. 水滾加鹽與油。", "2. 放入青菜燙熟。", "3. 撈起瀝乾。", "4. 拌入蒜泥與醬油膏。", "5. 或淋肉燥。"], nutrition: {calories: 80, protein: "2g", tags: ["高纖"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "未調味前夾出。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "s2", name: "涼拌小黃瓜", style: "中式", type: "side", description: "清脆開胃。", ingredients: [{name:"小黃瓜", amount:2, unit:"條"}, {name:"蒜頭", amount:3, unit:"瓣"}, {name:"醋", amount:10, unit:"ml"}], steps: ["1. 小黃瓜拍碎切段。", "2. 加鹽抓醃去水。", "3. 洗淨鹽分。", "4. 加入蒜碎、糖、醋。", "5. 冷藏醃製30分。"], nutrition: {calories: 50, protein: "1g", tags: ["涼拌"]}, petSuitability: {shareable: false, safetyLevel: 'forbidden', instruction: "醃漬食品不宜。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "s3", name: "凱薩沙拉", style: "西式", type: "side", description: "經典沙拉。", ingredients: [{name:"蘿美生菜", amount:100, unit:"g"}, {name:"麵包丁", amount:10, unit:"g"}, {name:"凱薩醬", amount:20, unit:"ml"}], steps: ["1. 生菜洗淨瀝乾剝片。", "2. 放入碗中。", "3. 撒上麵包丁與起司粉。", "4. 淋上凱薩醬。", "5. 拌勻即可。"], nutrition: {calories: 200, protein: "3g", tags: ["生食"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "僅給生菜部分。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "s4", name: "番茄豆腐湯", style: "中式", type: "side", description: "酸甜清爽。", ingredients: [{name:"牛番茄", amount:2, unit:"顆"}, {name:"豆腐", amount:0.5, unit:"盒"}], steps: ["1. 番茄切塊炒出紅油。", "2. 加入水煮滾。", "3. 放入豆腐塊。", "4. 煮5分鐘。", "5. 加鹽與香油。"], nutrition: {calories: 120, protein: "8g", tags: ["低卡"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "不喝湯，可吃料。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "s5", name: "玉米濃湯", style: "西式", type: "side", description: "香濃滑順。", ingredients: [{name:"玉米醬", amount:0.5, unit:"罐"}, {name:"雞蛋", amount:1, unit:"顆"}, {name:"火腿", amount:20, unit:"g"}], steps: ["1. 玉米醬加水煮滾。", "2. 加入火腿丁。", "3. 勾芡。", "4. 打入蛋花。", "5. 撒黑胡椒。"], nutrition: {calories: 200, protein: "6g", tags: ["湯品"]}, petSuitability: {shareable: false, safetyLevel: 'caution', instruction: "加工品與調味多。", nutritionNote: ""}, tasteProfile: 'neutral' },
    { id: "s6", name: "涼拌豆腐", style: "日式", type: "side", description: "夏日必備。", ingredients: [{name:"嫩豆腐", amount:1, unit:"盒"}, {name:"柴魚片", amount:2, unit:"g"}, {name:"醬油", amount:10, unit:"ml"}], steps: ["1. 豆腐倒扣盤中。", "2. 撒上柴魚片。", "3. 撒上蔥花。", "4. 淋上日式醬油。", "5. 即完成。"], nutrition: {calories: 100, protein: "8g", tags: ["無火"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "淋醬前取出豆腐。", nutritionNote: "植物蛋白。"}, tasteProfile: 'light' },
    { id: "s7", name: "茶碗蒸", style: "日式", type: "side", description: "滑嫩細緻。", ingredients: [{name:"雞蛋", amount:2, unit:"顆"}, {name:"高湯", amount:200, unit:"ml"}, {name:"魚板", amount:2, unit:"片"}], steps: ["1. 蛋液混合高湯過篩。", "2. 放入容器。", "3. 放入魚板與雞肉。", "4. 電鍋蒸15分鐘。", "5. 表面光滑即可。"], nutrition: {calories: 150, protein: "10g", tags: ["軟食"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "可食。", nutritionNote: ""}, tasteProfile: 'light' },
    { id: "s8", name: "炒綜合菇", style: "西式", type: "side", description: "多醣體。", ingredients: [{name:"鴻喜菇", amount:50, unit:"g"}, {name:"雪白菇", amount:50, unit:"g"}, {name:"奶油", amount:10, unit:"g"}], steps: ["1. 菇類去蒂剝開。", "2. 乾鍋煸炒出水份。", "3. 加入奶油與蒜末翻炒。", "4. 加鹽與黑胡椒。", "5. 撒上巴西里。"], nutrition: {calories: 120, protein: "4g", tags: ["高纖"]}, petSuitability: {shareable: true, safetyLevel: 'safe', instruction: "未調味前可給。", nutritionNote: ""}, tasteProfile: 'neutral' }
];

// --- [2.1 Local Mock Engine (核心邏輯)] ---

function generateLocalMockPlan(settings: GenerationSettings, profiles: any[]): any {
    // 1. Filter logic
    const activeProfiles = profiles.filter(p => settings.selectedProfiles.includes(p.id));
    const restrictions = activeProfiles.flatMap(p => [...(p.dietPrefs || []), ...(p.allergens || []), p.customRestriction]).filter(Boolean);
    const hasPet = activeProfiles.some(p => ['dog', 'cat'].includes(p.type));

    // Basic filtering
    let safePool = MOCK_DB.filter(dish => {
        // Filter allergens/restrictions (Simple keyword matching)
        const ingredientsStr = dish.ingredients.map(i => i.name).join(",");
        const isRestricted = restrictions.some((r: string) => {
            if (r.includes("牛") && (ingredientsStr.includes("牛") || dish.name.includes("牛"))) return true;
            if (r.includes("豬") && (ingredientsStr.includes("豬") || dish.name.includes("豬"))) return true;
            if (r.includes("蝦") && ingredientsStr.includes("蝦")) return true;
            if (r.includes("花生") && ingredientsStr.includes("花生")) return true;
            return false;
        });
        if (isRestricted) return false;
        return true;
    });

    // 2. Style Logic
    const stylePool: string[] = [];
    Object.entries(settings.styleWeights).forEach(([style, count]) => {
        for(let i=0; i<count; i++) stylePool.push(style.replace('料理', ''));
    });
    // Fill remaining days if any
    while(stylePool.length < settings.days) stylePool.push('中式'); // Default

    // 3. Build Plan
    const weeklyPlan: WeeklyPlanDay[] = [];
    
    // Shuffle helper
    const shuffle = (array: any[]) => array.sort(() => 0.5 - Math.random());

    for (let day = 1; day <= settings.days; day++) {
        const dayStyle = stylePool[day - 1] || '中式';
        const meals: MealGroup[] = [];

        // Determine dishes for this style
        const breakfastPool = shuffle(safePool.filter(d => d.type === 'breakfast'));
        let mainPool = shuffle(safePool.filter(d => d.type === 'main' && (d.style.includes(dayStyle) || dayStyle === '混搭')));
        // Fallback if specific style runs out
        if (mainPool.length === 0) mainPool = shuffle(safePool.filter(d => d.type === 'main'));
        const sidePool = shuffle(safePool.filter(d => d.type === 'side'));

        settings.mealsPerDay.forEach(mealType => {
            const dishes: Dish[] = [];
            if (mealType === 'breakfast') {
                if (breakfastPool.length > 0) dishes.push(breakfastPool.pop()!);
            } else {
                // Lunch/Dinner
                if (mainPool.length > 0) dishes.push(mainPool.pop()!);
                // Add side dishes if needed (simple logic: 1 main + sides)
                if (settings.dishesPerMeal > 1) {
                    for(let k=0; k < settings.dishesPerMeal - 1; k++) {
                        if(sidePool.length > 0) dishes.push(sidePool.pop()!);
                    }
                }
            }
            // Translate meal type to Chinese
            const typeLabel = mealType === 'breakfast' ? '早餐' : (mealType === 'lunch' ? '午餐' : '晚餐');
            meals.push({ type: typeLabel, dishes });
        });

        // AI Note Logic
        const dietGoal = settings.dietGoal;
        let note = `(模擬) 針對您的「${dietGoal}」目標，今日菜單已調整。`;
        if (dietGoal === '減脂/低碳') note = "(模擬) 減少了精緻澱粉，增加了蛋白質攝取。";
        if (hasPet) note += " 已標示寵物共食建議。";

        weeklyPlan.push({ day, style: dayStyle, meals, aiStrategyNote: note });
    }

    return { weeklyPlan, safetyReport: [] };
}

// --- [3. AI Service] ---

const SYSTEM_PROMPT_TEMPLATE = `
你是一位精通「臨床營養學」與「寵物營養學」的 AI 主廚。
你的任務是根據用戶的家庭成員結構、健康狀況、飲食禁忌、冰箱庫存，生成一份詳細的週菜單。

【核心原則】
1. **絕對避開禁忌**：若成員有「不吃牛」或「花生過敏」，請確保所有料理完全不含該成分。
2. **慢性病對應**：若成員有慢性病（如糖尿病、腎臟病），請務必在 healthTips 中標註該料理的注意事項。
3. **兒童照護**：若有「1-3歲(幼兒)」，請在 steps 或 healthTips 提醒「將食物切碎」或「煮軟」。
4. **寵物共食分析**：若家中有寵物，請嚴格分析每道菜對寵物的安全性 (safe/caution/forbidden)。洋蔥、巧克力、葡萄、木糖醇等絕對禁止。
5. **詳細食譜**：對於每道菜的 steps (烹飪步驟)，請務必提供 **至少 5 個詳細步驟**，包含備料、烹飪時間與火候細節。不要只寫「炒熟即可」。
6. **風格配比**：請嚴格遵守用戶指定的「中式/西式/日式」天數分配。
7. **口味標記**：請準確標記 tasteProfile (heavy/light/neutral)。

【格式要求】
請回傳 **嚴格的 JSON 格式**，確保所有屬性名稱 (Key) 都使用雙引號。
例如：{ "weeklyPlan": ... }
請勿包含任何 Markdown 標記 (如 \`\`\`json)，直接回傳 JSON 字串。
請檢查並不包含結尾逗號 (Trailing Commas)。

JSON 結構如下：
{
  "weeklyPlan": [
    {
      "day": 1,
      "style": "中式",
      "aiStrategyNote": "考量到爺爺有高血壓且全家不吃香菜，今日安排了清淡且無香菜的料理。",
      "meals": [
        {
          "type": "早餐",
          "dishes": [
            {
              "id": "gen_id_1",
              "name": "菜名",
              "style": "風格",
              "description": "描述",
              "ingredients": [{"name":"食材名", "amount": 100, "unit": "g"}],
              "steps": [
                "1. 將洋蔥切丁，雞胸肉切塊備用...",
                "2. 熱鍋後倒入少許橄欖油...",
                "3. 放入雞胸肉以中火乾煎至兩面金黃...",
                "4. 加入洋蔥丁翻炒至透明...",
                "5. 蓋上鍋蓋悶煮 5 分鐘即可起鍋。"
              ],
              "nutrition": { "calories": 300, "protein": "15g", "tags": ["標籤"] },
              "petSuitability": {
                "shareable": true,
                "safetyLevel": "safe",
                "instruction": "調味前先取出。",
                "nutritionNote": "提供優質蛋白。"
              },
              "healthTips": {
                "糖尿病": "此料理建議減少飯量。",
                "腎臟病": "建議川燙去除鉀離子。"
              },
              "tasteProfile": "light"
            }
          ]
        }
      ]
    }
  ],
  "safetyReport": []
}
`;

// [Updated] callGeminiAPI now uses generateLocalMockPlan
async function callGeminiAPI(apiKey: string, prompt: string, settings?: GenerationSettings, profiles?: any[]) {
  if (!apiKey) {
    // Simulate delay for realism
    return new Promise(resolve => {
        setTimeout(() => {
            if (settings && profiles) {
                resolve(generateLocalMockPlan(settings, profiles));
            } else {
                // Fallback for reroll (single dish) mock needs logic or just return random dish
                // For simplicity in single dish reroll without full context, pick random main
                const randomDish = MOCK_DB.filter(d => d.type === 'main')[Math.floor(Math.random() * 8)];
                resolve({ weeklyPlan: [{ meals: [{ dishes: [randomDish] }] }] });
            }
        }, 1500);
    });
  }

  const maxRetries = 3; // Reduced retries for faster fallback
  const backoffDelays = [1000, 2000, 4000];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });

      if (response.status === 503) {
        throw new Error(`503 Service Unavailable`);
      }

      if (!response.ok) throw new Error(`API Error: ${response.status}`);
      
      const data = await response.json();
      let text = data.candidates[0].content.parts[0].text;
      
      text = text.replace(/```json/g, "").replace(/```/g, "").trim();
      
      // [Robustness] Remove trailing commas
      text = text.replace(/,(\s*[}\]])/g, '$1');

      const firstBrace = text.indexOf('{');
      const lastBrace = text.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1) {
          text = text.substring(firstBrace, lastBrace + 1);
      }

      try {
          return JSON.parse(text);
      } catch (parseError) {
          console.error("JSON Parse Failed:", parseError);
          if (attempt === maxRetries) {
             // Fallback to local mock if API JSON is bad after retries
             if (settings && profiles) return generateLocalMockPlan(settings, profiles);
             return { _isError: true, _errorMessage: "JSON Parsing Failed" };
          }
          throw parseError; 
      }

    } catch (error: any) {
      console.warn(`Gemini API Attempt ${attempt + 1} Failed:`, error.message);
      
      if (attempt === maxRetries) {
        if (settings && profiles) return generateLocalMockPlan(settings, profiles); // Ultimate fallback
        return { _isError: true, _errorMessage: error.message };
      }
      const delay = backoffDelays[attempt] || 4000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

// --- UI Components ---

const Button = ({ children, onClick, variant = 'primary', className = "", disabled = false, size = 'normal' }: any) => {
  const sizeStyles = size === 'large' ? "px-10 py-3 text-base" : "px-6 py-3 text-sm";
  let variantStyles = "";
  if (variant === 'primary') variantStyles = 'bg-[#3E3C3A] text-white shadow-lg hover:bg-[#2C2A28]';
  else if (variant === 'secondary') variantStyles = 'bg-[#F3F4F6] text-[#3E3C3A] hover:bg-gray-200';
  else if (variant === 'outline') variantStyles = 'border-2 border-[#3E3C3A] text-[#3E3C3A] hover:bg-gray-50';

  return (
    <button onClick={onClick} disabled={disabled} className={`${sizeStyles} ${variantStyles} ${className} rounded-full font-bold transition-all transform active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed`} style={{ fontFamily: '"Noto Sans TC", sans-serif' }}>
      {children}
    </button>
  );
};

const BottomNav = ({ activeTab, onChange }: any) => {
  const tabs = [
    { id: 'HOME', label: '首頁', icon: <Home size={24} /> },
    { id: 'MEMBERS', label: '成員', icon: <Users size={24} /> },
    { id: 'ADD', label: '', icon: <div className="w-14 h-14 bg-[#3E3C3A] rounded-full flex items-center justify-center text-white shadow-lg -mt-6"><Plus size={32} /></div> },
    { id: 'SHOP', label: '採買', icon: <ShoppingBag size={24} /> },
    { id: 'PROFILE', label: '我的', icon: <User size={24} /> },
  ];

  return (
    <div className="absolute bottom-0 left-0 w-full bg-white border-t border-gray-100 px-6 py-2 flex justify-between items-end pb-6 z-[100] rounded-t-[32px] shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex flex-col items-center gap-1 w-14 transition-colors ${activeTab === tab.id ? 'text-[#3E3C3A]' : 'text-gray-300'}`}
        >
          {tab.icon}
          {tab.label && <span className="text-[10px] font-bold">{tab.label}</span>}
        </button>
      ))}
    </div>
  );
};

// --- Screens ---

const LandingScreen = ({ onNext, onOpenSettings }: { onNext: () => void, onOpenSettings: () => void }) => (
  <div className="flex flex-col items-center h-full text-center px-6 pt-32 animate-fade-in relative bg-[#F3EFE9]">
    <button onClick={onOpenSettings} className="absolute top-6 right-6 p-2 bg-white/50 rounded-full text-[#3E3C3A] hover:bg-white hover:shadow-sm transition-all flex items-center gap-2"><Settings size={20} /></button>
    <div className="flex flex-col items-center justify-center mb-8 transform scale-110">
        <svg viewBox="0 0 100 100" className="w-40 h-40 mb-4 drop-shadow-xl">
            <circle cx="50" cy="50" r="45" fill="#FFFFFF" />
            <rect x="25" y="65" width="50" height="4" rx="2" fill="#3E3C3A"/>
            <path d="M35 50 L65 50 L65 58 C65 62 62 64 58 64 L42 64 C38 64 35 62 35 58 Z" stroke="#3E3C3A" strokeWidth="3" strokeLinejoin="round" fill="none"/>
            <path d="M32 50 L68 50 L60 40 L40 40 Z" stroke="#3E3C3A" strokeWidth="3" strokeLinejoin="round" fill="none"/>
            <rect x="46" y="32" width="8" height="6" rx="2" fill="#D48C7D"/>
        </svg>
      <h1 className="text-4xl tracking-wide text-[#3E3C3A] mb-2" style={{ fontFamily: '"DM Serif Display", serif' }}>OneTable</h1>
      <p className="text-sm font-bold tracking-[0.4em] text-[#D48C7D]" style={{ fontFamily: '"Noto Serif TC", serif' }}>| 食現美好生活 |</p>
    </div>
    <div className="w-full max-w-xs mt-8 space-y-4">
      <div className="text-gray-500 text-sm font-medium leading-relaxed">
        旗艦版 V6.21.1<br />
        JSON Robustness
      </div>
      <Button onClick={onNext} variant="primary" size="large" className="w-full text-lg">
        開始體驗 <ArrowRight size={20} />
      </Button>
    </div>
  </div>
);

const ShopTab = ({ projects }: any) => {
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const globalShoppingList = useMemo(() => {
    const ingredientMap = new Map();
    projects.forEach((proj: Project) => {
      const pCount = proj.settings.selectedProfiles.length;
      proj.weeklyPlan.forEach(day => {
        day.meals.forEach(meal => {
          meal.dishes.forEach(dish => {
            dish.ingredients.forEach(ing => {
              const key = ing.name + " " + ing.unit;
              const current = ingredientMap.get(key) || { amount: 0, count: 0, name: ing.name, unit: ing.unit, projects: new Set() };
              ingredientMap.set(key, { ...current, amount: current.amount + (ing.amount * pCount), count: current.count + 1, projects: current.projects.add(proj.name) });
            });
          });
        });
      });
    });
    const fresh: any[] = [], pantry: any[] = [];
    const pantryKeywords = ["米", "麵", "油", "鹽", "醬", "醋", "糖", "粉", "乾", "豆漿", "茶", "奶", "蛋", "胡椒", "味琳"];
    ingredientMap.forEach(d => {
       const isPantry = pantryKeywords.some(k => d.name.includes(k));
       const item = { name: d.name, amount: `${Math.ceil(d.amount)} ${d.unit}`, note: `(${d.count}道菜)` };
       if(isPantry) pantry.push(item); else fresh.push(item);
    });
    return { fresh, pantry };
  }, [projects]);

  const handleCopy = (listType: 'FRESH' | 'PANTRY') => {
      const list = listType === 'FRESH' ? globalShoppingList.fresh : globalShoppingList.pantry;
      const title = listType === 'FRESH' ? '🥬 OneTable 生鮮採買清單 🛒' : '🧂 OneTable 乾貨補給清單 🥫';
      const intro = "親愛的，這是我們這週的魔法食材清單 ✨\n麻煩你囉～愛你 (´ε｀ )♡\n\n";
      const items = list.map(i => `▫️ ${i.name}: ${i.amount}`).join('\n');
      
      const text = `${title}\n${intro}${items}`;
      
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      setCopyStatus(listType); setTimeout(()=>setCopyStatus(null), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-[#F3EFE9] px-6 pt-12 pb-24 animate-fade-in">
        <div className="mb-6"><h1 className="text-3xl font-bold text-[#3E3C3A] font-serif mb-2">全域採買</h1><p className="text-sm text-gray-500">已合併 {projects.length} 個專案的所有食材需求</p></div>
        <div className="bg-white rounded-[32px] p-6 shadow-card flex-1 overflow-y-auto scrollbar-hide">
            <div className="flex justify-between items-center mb-4"><h3 className="font-bold flex items-center gap-2"><Leaf size={18} className="text-green-600"/> 生鮮</h3><button onClick={()=>handleCopy('FRESH')} className="text-gray-400 hover:text-[#3E3C3A]">{copyStatus==='FRESH'?'已複製':<Share2 size={18}/>}</button></div>
            <div className="space-y-3 mb-8">{globalShoppingList.fresh.map((i:any,idx:number)=>(<div key={idx} className="flex justify-between text-sm border-b border-gray-50 pb-2"><span className="font-bold text-[#3E3C3A] flex items-center gap-1">{i.name}</span><div className="text-right"><span className="block font-bold">{i.amount}</span><span className="text-[10px] text-gray-400">{i.note}</span></div></div>))}</div>
            <div className="flex justify-between items-center mb-4 border-t pt-4"><h3 className="font-bold flex items-center gap-2"><ShoppingBag size={18} className="text-yellow-600"/> 乾貨</h3><button onClick={()=>handleCopy('PANTRY')} className="text-gray-400 hover:text-[#3E3C3A]">{copyStatus==='PANTRY'?'已複製':<Share2 size={18}/>}</button></div>
            <div className="space-y-3">{globalShoppingList.pantry.map((i:any, idx:number)=>(<div key={idx} className="flex justify-between text-sm border-b border-gray-50 pb-2"><span className="font-bold text-[#3E3C3A]">{i.name}</span><div className="text-right"><span className="block font-bold">{i.amount}</span><span className="text-[10px] text-gray-400">{i.note}</span></div></div>))}</div>
        </div>
    </div>
  );
};

const ProfileTab = ({ apiKey, setApiKey, showToast, isModal, onClose }: any) => {
  const [inputKey, setInputKey] = useState(apiKey);
  const handleSave = () => { setApiKey(inputKey); showToast("API Key 已儲存", "success"); if(onClose) onClose(); };
  const MenuItem = ({ icon, color, label, subLabel }: any) => (
    <div className="bg-white p-4 rounded-2xl shadow-sm flex items-center gap-4 cursor-pointer hover:bg-gray-50 transition-all mb-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${color}`}>{icon}</div>
        <div className="flex-1"><h4 className="font-bold text-sm text-[#3E3C3A]">{label}</h4><p className="text-xs text-gray-400">{subLabel}</p></div><ChevronRight size={18} className="text-gray-300"/>
    </div>
  );
  return (
    <div className={`flex flex-col h-full bg-[#F3EFE9] px-6 ${isModal ? 'pt-6 pb-6' : 'pt-12 pb-24'} animate-fade-in`}>
      {!isModal && <h1 className="text-3xl font-bold text-[#3E3C3A] font-serif mb-6">個人中心</h1>}
      {!isModal && (<div className="bg-white p-6 rounded-[32px] shadow-sm mb-6 flex items-center gap-4"><div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-gray-400 text-2xl"><User/></div><div><h3 className="font-bold text-lg text-[#3E3C3A]">Demo User</h3><p className="text-xs text-gray-400">OneTable Premium</p></div></div>)}
      {!isModal && (
          <>
            <MenuItem icon={<Heart size={20} className="text-red-500"/>} color="bg-red-50" label="收藏食譜" subLabel="查看您按讚的料理" />
            <MenuItem icon={<Clock size={20} className="text-blue-500"/>} color="bg-blue-50" label="歷史紀錄" subLabel="回顧過去的計畫" />
            <div className="bg-white p-4 rounded-2xl shadow-sm mb-4"><div className="flex items-center gap-4 mb-4"><div className="w-10 h-10 rounded-full flex items-center justify-center bg-yellow-50"><Settings size={20} className="text-yellow-500"/></div><div className="flex-1"><h4 className="font-bold text-sm text-[#3E3C3A]">全域設定</h4><p className="text-xs text-gray-400">通知、連動、帳號管理</p></div></div><div className="bg-gray-50 p-3 rounded-xl"><label className="text-xs font-bold text-gray-400 block mb-2">API Key (Gemini)</label><div className="flex gap-2"><input type="password" value={inputKey} onChange={(e)=>setInputKey(e.target.value)} className="flex-1 bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs outline-none" placeholder="輸入 Key..."/><button onClick={handleSave} className="bg-[#3E3C3A] text-white text-xs px-3 py-1 rounded-lg">儲存</button></div></div></div>
          </>
      )}
      {isModal && (<div className="bg-white p-6 rounded-[32px] shadow-sm mb-6"><h3 className="font-bold text-lg text-[#3E3C3A] mb-4">API 設定</h3><input type="password" value={inputKey} onChange={(e) => setInputKey(e.target.value)} placeholder="在此貼上您的 API Key..." className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:border-[#D48C7D] mb-4"/><Button onClick={handleSave} className="w-full">儲存設定</Button></div>)}
    </div>
  );
};

const SetupScreen = ({ profiles, setProfiles, onNext, onBack, showNav, showToast }: any) => {
  const [modalMode, setModalMode] = useState<'ADD' | 'EDIT' | null>(null);
  const [tempProfile, setTempProfile] = useState<any>({});
  const isPet = (type: string) => type === 'dog' || type === 'cat';
  const openAddModal = () => { setModalMode('ADD'); setTempProfile({ id: Date.now(), name: "", type: "human", healthTags: [], dietPrefs: [], allergens: [], customRestriction: "", customDietPref: "", childAge: "" }); };
  const openEditModal = (profile: any) => { setModalMode('EDIT'); setTempProfile({ ...profile }); };
  const saveMember = () => { if(!tempProfile.name) { showToast("請輸入成員名稱", "error"); return; } const finalProfile = { ...tempProfile }; if (modalMode === 'ADD') setProfiles([...profiles, finalProfile]); else setProfiles(profiles.map((p: any) => p.id === tempProfile.id ? finalProfile : p)); setModalMode(null); showToast(modalMode === 'ADD' ? "成員已新增" : "成員已更新", "success"); };
  const toggleTag = (tag: string, listName: string) => { const list = tempProfile[listName] || []; const newList = list.includes(tag) ? list.filter((t: string) => t !== tag) : [...list, tag]; setTempProfile({ ...tempProfile, [listName]: newList }); };

  return (
    <div className={`flex flex-col h-full px-6 pt-12 pb-24 bg-[#F3EFE9]`}>
      <div className="mb-6 flex items-center justify-between"><div><h2 className="text-3xl text-[#3E3C3A] mb-2 font-serif">家庭成員庫</h2><p className="text-gray-500 text-sm">請詳細設定每位成員的飲食禁忌</p></div>{onBack && <button onClick={onBack} className="p-2 bg-white rounded-full text-[#3E3C3A] shadow-sm hover:bg-gray-50"><ArrowLeft size={20} /></button>}</div>
      <div className="flex-1 space-y-3 overflow-y-auto pb-4 scrollbar-hide">{profiles.map((profile: any) => (<div key={profile.id} className="bg-white p-4 rounded-[20px] flex items-center gap-4 shadow-sm relative group border border-transparent hover:border-[#D48C7D] transition-all"><div className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${isPet(profile.type) ? 'bg-orange-50 text-[#D48C7D]' : 'bg-gray-100 text-[#3E3C3A]'}`}>{getIcon(profile.type)}</div><div className="flex-1 min-w-0"><div className="flex items-center gap-2 mb-1.5"><span className="font-bold text-[#3E3C3A] text-lg truncate">{profile.name}</span><span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 uppercase">{TYPE_LABELS[profile.type] || profile.type}</span></div><div className="flex flex-wrap gap-1">{[...(profile.healthTags || []), ...(profile.allergens || []), ...(profile.dietPrefs || [])].slice(0,3).map((tag: string, i: number) => (<span key={i} className={`text-[9px] px-2 py-0.5 rounded font-bold ${profile.allergens?.includes(tag) ? 'bg-red-50 text-red-500' : 'bg-[#E0E7FF] text-[#4338CA]'}`}>{tag}</span>))}{((profile.healthTags?.length || 0) + (profile.allergens?.length || 0) + (profile.dietPrefs?.length || 0)) > 3 && <span className="text-xs text-gray-400">...</span>}</div></div><div className="flex gap-1"><button onClick={() => openEditModal(profile)} className="p-2 text-gray-300 hover:text-[#3E3C3A] bg-gray-50 rounded-full hover:bg-gray-100"><Edit2 size={16} /></button>{profile.id !== 1 && <button onClick={() => setProfiles(profiles.filter((p: any) => p.id !== profile.id))} className="p-2 text-gray-300 hover:text-red-500 bg-gray-50 rounded-full hover:bg-red-50"><Trash2 size={16} /></button>}</div></div>))}<button onClick={openAddModal} className="w-full py-4 border-2 border-dashed border-gray-300 rounded-[24px] text-gray-400 font-bold flex items-center justify-center gap-2 hover:border-[#D48C7D] hover:text-[#D48C7D] hover:bg-white/40"><Plus size={20} /> 新增成員</button></div>
      {onNext && !onBack && <Button onClick={onNext} size="large" className="w-full shadow-pill mt-4">完成設定，進入首頁</Button>}
      {modalMode && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-end justify-center">
          <div className="bg-white w-full max-w-md h-[90vh] rounded-t-[32px] p-6 flex flex-col animate-slide-up">
            <div className="flex justify-between items-center mb-6"><h3 className="font-bold text-xl text-[#3E3C3A]">{modalMode === 'ADD' ? '新增成員' : '編輯成員'}</h3><button onClick={() => setModalMode(null)} className="p-2 bg-gray-100 rounded-full"><X size={20} /></button></div>
            <div className="flex-1 overflow-y-auto space-y-8 pr-1 pb-10">
                <div><label className="text-xs font-bold text-gray-400 block mb-3">1. 類型</label><div className="grid grid-cols-5 gap-2">{['human', 'child', 'senior', 'dog', 'cat'].map(t => (<button key={t} onClick={() => setTempProfile({ ...tempProfile, type: t })} className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 h-20 transition-all ${tempProfile.type === t ? 'bg-[#3E3C3A] text-white border-[#3E3C3A] shadow-md' : 'border-gray-100 text-gray-400'}`}>{getIcon(t)}<span className="text-[10px] font-bold">{TYPE_LABELS[t]}</span></button>))}</div></div>
                <div><label className="text-xs font-bold text-gray-400 block mb-3">2. 稱呼</label><input value={tempProfile.name} onChange={e => setTempProfile({ ...tempProfile, name: e.target.value })} className="w-full p-4 bg-gray-50 rounded-2xl font-bold text-[#3E3C3A] outline-none focus:ring-2 focus:ring-[#D48C7D]" placeholder="例如：爸爸、小白" /></div>
                {tempProfile.type === 'child' && (<div><label className="text-xs font-bold text-gray-400 block mb-3">兒童年齡 (AI 將調整食物軟硬度)</label><div className="flex gap-2">{CHILD_AGE_OPTS.map(age => (<button key={age} onClick={() => setTempProfile({...tempProfile, childAge: age})} className={`flex-1 py-3 rounded-xl text-xs font-bold border transition-all ${tempProfile.childAge === age ? 'bg-[#3E3C3A] text-white border-[#3E3C3A]' : 'border-gray-200 text-gray-500'}`}>{age}</button>))}</div></div>)}
                <div><label className="text-xs font-bold text-gray-400 block mb-3">3. 健康關注</label><div className="flex flex-wrap gap-2">{(HEALTH_TAGS[tempProfile.type] || HEALTH_TAGS['human']).map(tag => (<button key={tag} onClick={() => toggleTag(tag, 'healthTags')} className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${tempProfile.healthTags?.includes(tag) ? 'bg-[#D48C7D] text-white border-[#D48C7D]' : 'bg-white text-gray-400 border-gray-200'}`}>{tag}</button>))}</div></div>
                {!isPet(tempProfile.type) && (
                  <>
                    <div><label className="text-xs font-bold text-gray-400 block mb-3">4. 飲食偏好</label><div className="flex flex-wrap gap-2 mb-3">{DIET_PREFS.map(pref => (<button key={pref} onClick={() => toggleTag(pref, 'dietPrefs')} className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${tempProfile.dietPrefs?.includes(pref) ? 'bg-[#9AB098] text-white border-[#9AB098]' : 'bg-white text-gray-400 border-gray-200'}`}>{pref}</button>))}</div><input value={tempProfile.customDietPref || ""} onChange={e => setTempProfile({ ...tempProfile, customDietPref: e.target.value })} className="w-full p-4 bg-white border border-gray-200 rounded-2xl text-sm placeholder-gray-300 text-[#3E3C3A] outline-none focus:ring-2 focus:ring-[#9AB098]" placeholder="其他偏好 (如: 不吃內臟、不吃皮)..." /></div>
                    <div className="bg-red-50 p-5 rounded-[24px] border border-red-100"><label className="text-xs font-bold text-red-400 block mb-3 flex items-center gap-1"><AlertTriangle size={14}/> 5. 絕對過敏原 / 禁忌</label><div className="flex flex-wrap gap-2 mb-4">{COMMON_ALLERGENS.map(allergen => (<button key={allergen} onClick={() => toggleTag(allergen, 'allergens')} className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${tempProfile.allergens?.includes(allergen) ? 'bg-[#EF4444] text-white border-[#EF4444]' : 'bg-white text-gray-400 border-gray-200'}`}>{allergen}</button>))}</div><input value={tempProfile.customRestriction || ""} onChange={e => setTempProfile({ ...tempProfile, customRestriction: e.target.value })} className="w-full p-4 bg-white border border-red-100 rounded-2xl text-sm placeholder-red-200 text-red-500 outline-none focus:ring-2 focus:ring-red-200" placeholder="其他特殊過敏原..." /></div>
                  </>
                )}
            </div>
            <div className="pt-4 border-t border-gray-100 bg-white"><Button onClick={saveMember} className="w-full shadow-lg">{modalMode === 'ADD' ? '確認新增' : '儲存'}</Button></div>
          </div>
        </div>
      )}
    </div>
  );
};

const WizardScreen = ({ settings, setSettings, profiles, onNext, onBack, projectName, setProjectName, isGenerating, apiKey }: any) => {
  const [step, setStep] = useState(1);
  const handleFridgeInput = (text: string) => setSettings({ ...settings, fridgeIngredients: text.split(/[,, \s]+/).filter(Boolean) });
  
  const handleGenerate = () => { onNext(); }

  useEffect(() => {
      if(Object.keys(settings.styleWeights || {}).length === 0) {
          setSettings({...settings, styleWeights: { '中式料理': 3, '西式料理': 0, '日式料理': 0 }});
      }
  }, []);

  const totalAssigned = Object.values(settings.styleWeights || {}).reduce((a:any, b:any) => a + b, 0) as number;

  const Counter = ({ value, onChange, min, max }: any) => (
      <div className="flex items-center gap-3"><button onClick={() => onChange(Math.max(min, value - 1))} className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-600 hover:bg-gray-200 transition-all"><Minus size={18}/></button><span className="font-bold text-xl w-6 text-center text-[#3E3C3A]">{value}</span><button onClick={() => onChange(Math.min(max, value + 1))} className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-600 hover:bg-gray-200 transition-all"><Plus size={18}/></button></div>
  );

  return (
    <div className="flex flex-col h-full px-6 pt-12 pb-24 bg-[#F3EFE9]">
      <div className="flex items-center gap-2 mb-6"><button onClick={step === 1 ? onBack : () => setStep(step - 1)} className="p-1"><ArrowLeft size={24} className="text-[#3E3C3A]"/></button><span className="text-sm font-bold text-gray-400">專案設定 {step}/3</span></div>
      <div className="flex-1 overflow-y-auto pr-1 space-y-6 scrollbar-hide">
        {step === 1 && (
          <>
            <div><label className="text-lg font-bold text-[#3E3C3A] block mb-2">專案名稱</label><div className="bg-white rounded-[24px] p-1"><input value={projectName} onChange={e => setProjectName(e.target.value)} className="w-full p-4 bg-transparent font-bold text-lg text-[#3E3C3A] outline-none placeholder-gray-300" placeholder="新菜單計畫" /></div></div>
            <div className="bg-[#E3F2FD] p-5 rounded-[24px] border border-[#BBDEFB]"><label className="text-sm font-bold text-[#1565C0] block mb-2 flex items-center gap-2"><Snowflake size={16} /> 冰箱許願池</label><input className="w-full p-3 bg-white rounded-xl text-sm border-none outline-none focus:ring-2 focus:ring-[#2196F3] text-[#1565C0]" placeholder="輸入想消耗的食材 (如: 洋蔥 雞蛋)" defaultValue={settings.fridgeIngredients?.join(" ")} onBlur={(e) => handleFridgeInput(e.target.value)} /><p className="text-[10px] text-[#64B5F6] mt-2">AI 將會優先為您安排包含這些食材的料理。</p></div>
            <div className="bg-white p-5 rounded-[24px] shadow-sm flex justify-between items-center"><span className="font-bold text-[#3E3C3A] text-lg whitespace-nowrap">規劃天數 (Days)</span><Counter value={settings.days} onChange={(v: number) => setSettings({...settings, days: v})} min={1} max={7} /></div>
            <div className="bg-white p-5 rounded-[24px] shadow-sm flex justify-between items-center"><span className="font-bold text-[#3E3C3A] text-lg whitespace-nowrap">每餐道數 (Dishes)</span><Counter value={settings.dishesPerMeal} onChange={(v: number) => setSettings({...settings, dishesPerMeal: v})} min={1} max={5} /></div>
            <div className="bg-white p-5 rounded-[24px] shadow-sm"><span className="font-bold text-[#3E3C3A] text-lg block mb-4">每日餐別</span><div className="flex gap-3">{['breakfast', 'lunch', 'dinner'].map(meal => (<button key={meal} onClick={() => { const cur = settings.mealsPerDay; setSettings({ ...settings, mealsPerDay: cur.includes(meal) ? cur.filter((m: string) => m !== meal) : [...cur, meal] }) }} className={`flex-1 py-3 rounded-xl text-sm font-bold border transition-all ${settings.mealsPerDay.includes(meal) ? 'bg-[#3E3C3A] text-white border-[#3E3C3A]' : 'bg-white text-gray-400 border-gray-100 hover:bg-gray-50'}`}>{meal === 'breakfast' ? '早餐' : meal === 'lunch' ? '午餐' : '晚餐'}</button>))}</div></div>
          </>
        )}
        {step === 2 && (
          <div className="space-y-8">
            <div>
                <h2 className="text-2xl font-bold text-[#3E3C3A] mb-4">2.1 料理風格</h2>
                <div className="bg-white p-5 rounded-[24px] shadow-sm space-y-4">
                    {['中式料理', '西式料理', '日式料理'].map(style => {
                        const count = settings.styleWeights[style] || 0;
                        return (
                            <div key={style} className="flex justify-between items-center">
                                <span className="font-bold text-[#3E3C3A]">{style}</span>
                                <div className="flex items-center gap-3">
                                    <button onClick={()=>{
                                        if(count > 0) setSettings({...settings, styleWeights: {...settings.styleWeights, [style]: count - 1}});
                                    }} className="w-10 h-10 flex items-center justify-center text-gray-400 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"><Minus size={16}/></button>
                                    <span className="font-bold text-lg w-10 text-center">{count} 天</span>
                                    <button onClick={()=>{
                                        if(totalAssigned < settings.days) setSettings({...settings, styleWeights: {...settings.styleWeights, [style]: count + 1}});
                                    }} className={`w-10 h-10 flex items-center justify-center rounded-lg transition-colors ${totalAssigned < settings.days ? 'text-[#3E3C3A] bg-gray-100 hover:bg-gray-200' : 'text-gray-200 bg-gray-50 cursor-not-allowed'}`}><Plus size={16}/></button>
                                </div>
                            </div>
                        )
                    })}
                    <div className="text-right text-xs text-gray-400 pt-2 border-t border-gray-50">已分配: {totalAssigned} / {settings.days} 天</div>
                </div>
            </div>
            <div>
                <h2 className="text-2xl font-bold text-[#3E3C3A] mb-4">2.2 飲食目標</h2>
                <div className="grid grid-cols-2 gap-3">
                    {['均衡飲食', '減脂/低碳', '增肌/高蛋白', '清淡/顧胃'].map(goal => (
                        <button key={goal} onClick={() => setSettings({ ...settings, dietGoal: goal })} className={`p-4 rounded-2xl text-sm font-bold border-2 text-left transition-all ${settings.dietGoal === goal ? 'bg-[#3E3C3A] text-white border-[#3E3C3A] shadow-md' : 'bg-white border-transparent text-[#3E3C3A]'}`}>{goal}</button>
                    ))}
                </div>
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-[#3E3C3A]">此專案的用餐成員</h2>
            <div className="grid grid-cols-2 gap-3">
                {profiles.map((p: any) => {
                    const isSelected = settings.selectedProfiles.includes(p.id);
                    return (
                        <button key={p.id} onClick={() => { const cur = settings.selectedProfiles; setSettings({ ...settings, selectedProfiles: cur.includes(p.id) ? cur.filter((id: any) => id !== p.id) : [...cur, p.id] }) }} className={`p-6 rounded-[24px] flex flex-col items-center gap-3 relative transition-all ${isSelected ? 'bg-[#3E3C3A] text-white shadow-lg transform scale-[1.02]' : 'bg-white text-[#3E3C3A] shadow-sm'}`}>
                            {isSelected && <div className="absolute top-3 right-3 text-[#D48C7D]"><Check size={20} /></div>}
                            <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl ${isSelected ? 'bg-white/20' : 'bg-gray-100 text-gray-400'}`}>{getIcon(p.type)}</div>
                            <span className="block font-bold text-lg">{p.name}</span>
                            {(p.healthTags || []).length > 0 && <span className={`text-[10px] px-2 py-1 rounded-full ${isSelected ? 'bg-[#D48C7D] text-white' : 'bg-red-50 text-red-400'}`}>{p.healthTags[0]}</span>}
                        </button>
                    )
                })}
            </div>
          </div>
        )}
      </div>
      <Button onClick={step < 3 ? () => setStep(step + 1) : handleGenerate} size="large" className="w-full shadow-pill mt-4" disabled={isGenerating || (step === 2 && totalAssigned !== settings.days) || (step === 3 && settings.selectedProfiles.length === 0)}>
        {isGenerating ? <div className="flex items-center gap-2"><Loader2 className="animate-spin" /> AI 正在調配菜單...</div> : (step === 3 ? '生成菜單' : '下一步')}
      </Button>
    </div>
  );
};

const ResultScreen = ({ project, profiles, onBack, apiKey, onUpdateProject, onOpenSettings, onRegenerate }: any) => {
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [caregiverMode, setCaregiverMode] = useState(false);
  const activeProfiles = profiles.filter((p: any) => project.settings.selectedProfiles.includes(p.id));
  const activeHealthTags = activeProfiles.flatMap((p: any) => p.healthTags || []);
  const hasPet = activeProfiles.some((p: any) => p.type === 'dog' || p.type === 'cat');

  const handleRerollDish = async (dayIdx: number, mealIdx: number, dishIdx: number, currentDish: Dish) => {
      // [Update] If no key, reroll using local logic
      if(!apiKey) { 
          const newDish = MOCK_DB.filter(d => d.type === currentDish.type && d.id !== currentDish.id)[Math.floor(Math.random() * 5)] || currentDish;
          const newPlan = JSON.parse(JSON.stringify(project.weeklyPlan));
          newPlan[dayIdx].meals[mealIdx].dishes[dishIdx] = newDish;
          onUpdateProject({...project, weeklyPlan: newPlan});
          return;
      }
      
      const newPlan = JSON.parse(JSON.stringify(project.weeklyPlan));
      newPlan[dayIdx].meals[mealIdx].dishes[dishIdx] = { ...currentDish, name: "AI 正在重骰...", description: "請稍候..." };
      onUpdateProject({...project, weeklyPlan: newPlan});

      const prompt = `
        ${SYSTEM_PROMPT_TEMPLATE}
        【任務：單道菜色重骰】
        原菜色：${currentDish.name}。
        請生成一道與原菜色風格相似 (${currentDish.style})，但完全不同的新菜色。
        限制：排除原本的食材。
        請只回傳包含這 "weeklyPlan" (僅含該餐該道菜) 的 JSON。
      `;
      
      const res: any = await callGeminiAPI(apiKey, prompt);
      if(res && res.weeklyPlan && res.weeklyPlan[0] && res.weeklyPlan[0].meals[0].dishes[0]) {
          const newDish = res.weeklyPlan[0].meals[0].dishes[0];
          newPlan[dayIdx].meals[mealIdx].dishes[dishIdx] = newDish;
          onUpdateProject({...project, weeklyPlan: newPlan});
      } else {
          newPlan[dayIdx].meals[mealIdx].dishes[dishIdx] = currentDish;
          onUpdateProject({...project, weeklyPlan: newPlan});
          alert("AI 生成失敗，請重試");
      }
  };

  return (
    <div className="flex flex-col h-full bg-[#F3EFE9] animate-fade-in relative">
      <div className="px-6 pt-12 pb-2 sticky top-0 bg-[#F3EFE9] z-10">
        <div className="flex justify-between items-center mb-4"><button onClick={onBack} className="flex items-center gap-1 text-[#3E3C3A] font-bold bg-white/50 px-3 py-1.5 rounded-full hover:bg-white transition-all"><Home size={16} /> <span className="text-xs">回首頁</span></button><h2 className="text-xl font-bold font-serif text-[#3E3C3A]">{project.name}</h2><div className="flex gap-2">{!apiKey && (<button onClick={onOpenSettings} className="p-2 rounded-xl border bg-white text-red-400 border-red-200 animate-pulse"><Key size={20}/></button>)}<button onClick={() => setCaregiverMode(!caregiverMode)} className={`p-2 rounded-xl border ${caregiverMode ? 'bg-[#9AB098] text-white' : 'bg-white text-gray-400'}`}>{caregiverMode ? <Eye size={20} /> : <Activity size={20} />}</button></div></div>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-2 pb-24 scrollbar-hide">
        <button onClick={onRegenerate} className="w-full py-3 mb-6 bg-white border border-[#D48C7D] text-[#D48C7D] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#D48C7D] hover:text-white transition-all shadow-sm">
            <Calendar size={16}/> 規劃下一週菜單 (週期更新)
        </button>

        {project.weeklyPlan.map((day: WeeklyPlanDay, dIdx: number) => (
          <div key={dIdx} className={`rounded-[32px] p-6 shadow-card transition-colors mb-6 ${caregiverMode ? 'bg-[#F1F8E9] border-2 border-[#C5E1A5]' : 'bg-white'}`}>
            <div className="flex justify-between mb-4 border-b border-gray-100 pb-2"><span className="text-2xl font-bold font-serif">Day {day.day}</span></div>
            {!caregiverMode && day.aiStrategyNote && (<div className={`mb-4 p-3 rounded-xl border flex gap-2 flex-col items-start ${!apiKey ? 'bg-blue-50 border-blue-200' : 'bg-indigo-50 border-indigo-100'}`}><div className="flex gap-2 items-start"><Sparkles size={16} className={`${!apiKey ? 'text-blue-500' : 'text-indigo-500'} shrink-0 mt-0.5`}/><p className={`text-xs font-bold leading-relaxed ${!apiKey ? 'text-blue-700' : 'text-indigo-700'}`}>{day.aiStrategyNote}</p></div>{!apiKey && (<button onClick={onOpenSettings} className="text-[10px] bg-blue-600 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-blue-700 transition-all self-end">設定 API Key</button>)}</div>)}
            {day.meals.map((meal, mIdx) => (
              <div key={mIdx} className="mb-6 last:mb-0">
                <h4 className="text-xs font-bold text-gray-400 mb-2">{meal.type}</h4>
                {meal.dishes.map((dish, dishIdx) => (
                  <div key={dishIdx} onClick={() => setSelectedDish(dish)} className="mb-4 group relative cursor-pointer">
                    {!caregiverMode && (
                        <button 
                            onClick={(e) => { e.stopPropagation(); handleRerollDish(dIdx, mIdx, dishIdx, dish); }} 
                            className="absolute -right-2 -top-2 bg-white shadow-md p-1.5 rounded-full text-gray-400 hover:text-[#3E3C3A] hover:scale-110 transition-all z-10"
                        >
                            <RefreshCw size={14}/>
                        </button>
                    )}
                    <div className="flex justify-between items-start pr-8"><h3 className={`font-bold ${caregiverMode ? 'text-xl text-[#33691E]' : 'text-lg text-[#3E3C3A]'}`}>{dish.name}</h3>{!caregiverMode && <span className="text-[10px] bg-gray-50 px-2 py-1 rounded whitespace-nowrap">{dish.nutrition.calories} kcal</span>}</div>
                    
                    {!caregiverMode && (
                        <div className="flex gap-1 mt-1 flex-wrap">
                            {dish.ingredients.some(i => MARKET_DEALS.includes(i.name)) && (
                                <span className="text-[9px] bg-orange-100 text-orange-600 px-1 rounded flex items-center gap-0.5 font-bold"><Wallet size={8}/> 特價</span>
                            )}
                            {dish.tasteProfile && (
                                <span className={`text-[9px] px-1 rounded flex items-center gap-0.5 ${dish.tasteProfile === 'heavy' ? 'bg-red-100 text-red-500' : (dish.tasteProfile === 'light' ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-500')}`}>
                                    {dish.tasteProfile === 'heavy' ? '🌶️ 重口味' : (dish.tasteProfile === 'light' ? '🥗 清淡' : '⚖️ 均衡')}
                                </span>
                            )}
                            {project.settings.fridgeIngredients?.some((f:string) => dish.ingredients.some(i => i.name.includes(f))) && <span className="text-[9px] bg-blue-100 text-blue-600 px-1 rounded flex items-center gap-0.5"><Snowflake size={8}/> 冰箱</span>}
                            {Object.keys(dish.healthTips || {}).some(k => activeHealthTags.includes(k)) && <span className="text-[9px] bg-red-100 text-red-500 px-1 rounded flex items-center gap-0.5"><AlertTriangle size={8}/> 健康注意</span>}
                        </div>
                    )}

                    {caregiverMode ? (<div className="mt-2 bg-white/60 p-3 rounded-xl border border-[#DCEDC8]">{hasPet && (<div className={`flex items-start gap-2 mb-2 ${dish.petSuitability.safetyLevel === 'forbidden' ? 'text-red-600' : 'text-[#558B2F]'}`}>{dish.petSuitability.safetyLevel === 'forbidden' ? <X size={16}/> : <Check size={16}/>}<div className="flex-1"><p className="text-sm font-bold">{dish.petSuitability.shareable ? '可共食' : '不可共食'}</p><p className="text-xs">{dish.petSuitability.instruction}</p></div></div>)}{Object.keys(dish.healthTips || {}).length > 0 && (<div className="pt-2 border-t border-green-200">{Object.entries(dish.healthTips || {}).map(([key, val], i) => (activeHealthTags.includes(key) && <p key={i} className="text-xs text-[#33691E] mt-1">🩺 {key}: {String(val)}</p>))}</div>)}</div>) : (<p className="text-xs text-gray-500 line-clamp-1 mt-1">{dish.description}</p>)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      {selectedDish && (
        <div className="fixed inset-0 bg-black/60 z-[200] flex items-end justify-center" onClick={() => setSelectedDish(null)}>
          <div className="bg-white w-full max-w-md h-[85vh] rounded-t-[32px] overflow-hidden flex flex-col animate-slide-up" onClick={e => e.stopPropagation()}>
            <div className="bg-gray-100 h-48 relative flex items-center justify-center text-gray-300"><ChefHat size={48} /><button onClick={() => setSelectedDish(null)} className="absolute top-4 right-4 bg-black/20 p-2 rounded-full text-white"><X size={20} /></button></div>
            <div className="p-6 overflow-y-auto space-y-6 pb-12">
              <div><h2 className="text-2xl font-bold text-[#3E3C3A] mb-1">{selectedDish.name}</h2><div className="flex gap-2"><span className="text-xs bg-[#3E3C3A] text-white px-2 py-1 rounded">{selectedDish.style}</span><span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">蛋白質 {selectedDish.nutrition.protein}</span></div><p className="text-sm text-gray-500 mt-2">{selectedDish.description}</p></div>
              <div><h4 className="font-bold text-[#3E3C3A] mb-3 flex items-center gap-2"><Utensils size={18} className="text-[#D48C7D]" /> 烹飪步驟</h4><div className="space-y-4">{selectedDish.steps.map((step, i) => (<div key={i} className="flex gap-3"><div className="w-6 h-6 rounded-full bg-[#3E3C3A] text-white flex items-center justify-center text-xs shrink-0 font-bold mt-0.5">{i + 1}</div><p className="text-sm text-gray-600 leading-relaxed">{step}</p></div>))}</div></div>
              {selectedDish.healthTips && Object.keys(selectedDish.healthTips).some(k => activeHealthTags.includes(k)) && (<div className="p-4 rounded-2xl bg-[#FFF3E0] border border-[#FFE0B2]"><h4 className="font-bold text-sm mb-3 flex items-center gap-2 text-[#E65100]"><Stethoscope size={16} /> 慢性病/健康警示</h4><div className="space-y-2">{Object.entries(selectedDish.healthTips).filter(([k]) => activeHealthTags.includes(k)).map(([key, val]) => (<div key={key} className="flex gap-2 items-start"><span className="text-[10px] bg-white text-[#E65100] px-2 py-0.5 rounded border border-[#FFE0B2] shrink-0 mt-0.5">{key}</span><p className="text-xs text-[#E65100] leading-relaxed">{String(val)}</p></div>))}</div></div>)}
              {hasPet && (<div className={`p-4 rounded-2xl border ${selectedDish.petSuitability.safetyLevel === 'safe' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}><h4 className={`font-bold text-sm mb-2 flex items-center gap-2 ${selectedDish.petSuitability.safetyLevel === 'safe' ? 'text-green-700' : 'text-red-700'}`}><ShieldCheck size={16} /> {selectedDish.petSuitability.shareable ? '寵物共食指南' : '寵物不宜'}</h4><div className="text-xs text-gray-700 mb-2 font-bold">{selectedDish.petSuitability.instruction}</div>{selectedDish.petSuitability.nutritionNote && <div className="text-[10px] text-gray-500 bg-white/60 p-2 rounded-lg">🐾 {selectedDish.petSuitability.nutritionNote}</div>}</div>)}
              <div><h4 className="font-bold text-[#3E3C3A] mb-3 flex items-center gap-2"><ShoppingBag size={18} className="text-[#D48C7D]" /> 食材</h4><div className="flex flex-wrap gap-2">{selectedDish.ingredients.map((ing, i) => (<span key={i} className={`text-xs px-3 py-2 rounded-lg border ${project.settings.fridgeIngredients?.some((f:string) => ing.name.includes(f)) ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-gray-50 border-gray-100 text-gray-600'}`}>{ing.name} <span className="font-bold">{ing.amount} {ing.unit}</span></span>))}</div></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Main App ---

export default function OneTablePro() {
  const [currentStep, setCurrentStep] = useState('LANDING');
  const [currentTab, setCurrentTab] = useState('HOME');
  const [profiles, setProfiles] = useState([{ id: 1, name: "我(主廚)", type: "human", healthTags: [], dietPrefs: [], allergens: [] }]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [apiKey, setApiKey] = useState("");
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error' | 'info'} | null>(null);
  const [showApiModal, setShowApiModal] = useState(false);

  const [wizProjectName, setWizProjectName] = useState("");
  const [wizSettings, setWizSettings] = useState<GenerationSettings>({ days: 3, mealsPerDay: ['dinner'], dishesPerMeal: 3, dietGoal: '均衡飲食', styleWeights: {}, selectedProfiles: [1] });
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); }
  }, []);

  const handleDeleteProject = (id: string) => { setProjects(prev => prev.filter(p => p.id !== id)); };
  const showToast = (message: string, type: 'success' | 'error' | 'info') => { setToast({ message, type }); };

  const generateProject = async (overrideSettings?: any) => {
    try {
        setIsGenerating(true);
        const targetSettings = overrideSettings || wizSettings; 
        
        if(!apiKey) { showToast("使用模擬模式，體驗 OneTable 魔法...", "info"); } else { showToast("AI 營養師正在分析冰箱庫存...", "info"); }
        const activeProfiles = profiles.filter(p => targetSettings.selectedProfiles.includes(p.id));
        const activeHealthTags = activeProfiles.flatMap(p => p.healthTags || []).join(", ");
        const activeRestrictions = activeProfiles.flatMap(p => [ ...(p.dietPrefs || []), ...(p.allergens || []), p.customRestriction, p.customDietPref ]).filter(Boolean).join(", ");
        const fridge = targetSettings.fridgeIngredients?.join(", ") || "無";
        const childContext = activeProfiles.find(p => p.type === 'child')?.childAge ? `兒童年齡: ${activeProfiles.find(p => p.type === 'child')?.childAge} (請注意食物軟硬度與大小)` : "";
        const petContext = activeProfiles.some(p => ['dog', 'cat'].includes(p.type)) ? "有寵物共食需求，請提供 petSuitability 欄位" : "無寵物";
        const prompt = `${SYSTEM_PROMPT_TEMPLATE}【用戶需求】1. 規劃天數: ${targetSettings.days} 天 2. 餐別: ${targetSettings.mealsPerDay.join(", ")} 3. 每餐道數: ${targetSettings.dishesPerMeal} 道 4. 飲食目標: ${targetSettings.dietGoal} 5. 冰箱庫存: ${fridge} 6. 風格配比: ${JSON.stringify(targetSettings.styleWeights)}【用餐成員健康檔案】- 健康標籤: ${activeHealthTags}- 絕對禁忌: ${activeRestrictions}- ${childContext}- 寵物狀況: ${petContext}`;
        
        // Pass settings and profiles to callGeminiAPI for local mock generation
        const result: any = await callGeminiAPI(apiKey, prompt, targetSettings, profiles);
        
        if(result && result.weeklyPlan) {
            if(result._isError) { showToast("連線錯誤，已切換至本地運算模式", "error"); }
            
            const newProject: Project = { 
                id: `proj_${Date.now()}`, 
                name: overrideSettings ? `${targetSettings.name || '菜單'} (新週期)` : (wizProjectName || "我的新菜單"), 
                icon: <ChefHat />, 
                settings: targetSettings, 
                weeklyPlan: result.weeklyPlan, 
                createdAt: Date.now(), 
                safetyReport: result.safetyReport 
            };
            
            setProjects(prev => [newProject, ...prev]);
            setActiveProjectId(newProject.id);
            setCurrentStep('MAIN_APP');
            setCurrentTab('HOME');
            if(!result._isError && apiKey) { showToast("菜單生成成功！", "success"); }
        }
    } catch (e) { console.error("Generation Error", e); showToast("發生錯誤，請重試", "error"); } finally { setIsGenerating(false); }
  };

  const renderContent = () => {
    if (currentStep === 'LANDING') return <LandingScreen onNext={() => setCurrentStep('MAIN_APP')} onOpenSettings={() => setShowApiModal(true)} />;
    if (currentStep === 'WIZARD') return <WizardScreen settings={wizSettings} setSettings={setWizSettings} profiles={profiles} projectName={wizProjectName} setProjectName={setWizProjectName} isGenerating={isGenerating} onNext={() => generateProject()} onBack={() => setCurrentStep('MAIN_APP')} apiKey={apiKey} />;
    if (currentStep === 'MAIN_APP') {
      if (activeProjectId && currentTab === 'HOME') { 
          const proj = projects.find(p => p.id === activeProjectId); 
          if(proj) return <ResultScreen 
            project={proj} 
            profiles={profiles} 
            onBack={() => setActiveProjectId(null)} 
            apiKey={apiKey} 
            onUpdateProject={(p:Project) => setProjects(prev => prev.map(old => old.id === p.id ? p : old))} 
            onOpenSettings={() => setShowApiModal(true)} 
            onRegenerate={() => generateProject({ ...proj.settings, name: proj.name })}
          />; 
      }
      switch (currentTab) {
        case 'HOME': return (<div className="flex flex-col h-full bg-[#F3EFE9] px-6 pt-12 pb-24 animate-fade-in"><div className="flex justify-between items-center mb-6"><div><h1 className="text-3xl font-bold text-[#3E3C3A] font-serif">我的餐桌</h1><p className="text-sm text-gray-500">午安，今天要管理哪個計畫？</p></div><div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm text-[#3E3C3A] font-bold"><User /></div></div>{projects.length === 0 ? (<div className="flex flex-col items-center justify-center h-64 text-gray-400"><FolderPlus size={48} className="mb-4 opacity-50"/><p>點擊下方 + 建立第一個菜單</p></div>) : (<div className="space-y-4 overflow-y-auto pb-4 scrollbar-hide">{projects.map(p => (<div key={p.id} onClick={() => setActiveProjectId(p.id)} className="bg-white p-5 rounded-[24px] shadow-sm border border-transparent hover:border-[#D48C7D] transition-all cursor-pointer relative group"><div className="flex justify-between items-start mb-2"><div className="flex items-center gap-3"><div className="w-12 h-12 rounded-full bg-[#F3EFE9] flex items-center justify-center text-2xl text-[#3E3C3A]">{p.icon}</div><div><h3 className="font-bold text-lg text-[#3E3C3A]">{p.name}</h3><p className="text-xs text-gray-400">{p.settings.days} 天 {p.settings.selectedProfiles.length}人用餐</p></div></div><button onClick={(e) => { e.stopPropagation(); handleDeleteProject(p.id); }} className="p-2 text-gray-300 hover:text-red-500 rounded-full hover:bg-red-50"><Trash2 size={18}/></button></div><div className="flex -space-x-2 pl-2">{p.settings.selectedProfiles.slice(0,5).map(pid => { const profile = profiles.find(pr => pr.id === pid); return profile ? (<div key={pid} className="w-6 h-6 rounded-full bg-white border border-gray-100 flex items-center justify-center text-[10px] text-gray-500 shadow-sm" title={profile.name}>{getIcon(profile.type)}</div>) : null; })}</div></div>))}</div>)}</div>);
        case 'MEMBERS': return <SetupScreen profiles={profiles} setProfiles={setProfiles} showNav={true} showToast={showToast} />;
        case 'ADD': return null;
        case 'SHOP': return <ShopTab projects={projects} />;
        case 'PROFILE': return <ProfileTab apiKey={apiKey} setApiKey={setApiKey} showToast={showToast} />;
        default: return null;
      }
    }
    return null;
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 font-sans sm:p-4">
      <div className="w-full h-screen sm:h-[800px] sm:max-w-md bg-[#F3EFE9] sm:rounded-[40px] shadow-2xl overflow-hidden relative sm:border-[8px] sm:border-white ring-1 ring-gray-900/5 flex flex-col">
        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
        {isGenerating && <div className="absolute inset-0 bg-white/80 z-[500] flex flex-col items-center justify-center backdrop-blur-sm"><Loader2 className="w-12 h-12 text-[#3E3C3A] animate-spin mb-4"/><p className="font-bold text-[#3E3C3A]">AI 主廚正在規劃中...</p></div>}
        <div className="flex-1 overflow-hidden relative">{renderContent()}</div>
        {['MAIN_APP', 'WIZARD'].includes(currentStep) && <BottomNav activeTab={currentTab} onChange={(tab: string) => { if (tab === 'ADD') { setWizProjectName(""); setWizSettings({ days: 3, mealsPerDay: ['dinner'], dishesPerMeal: 3, dietGoal: '均衡飲食', styleWeights: {}, selectedProfiles: [1] }); setCurrentStep('WIZARD'); } else { setCurrentStep('MAIN_APP'); setCurrentTab(tab); setActiveProjectId(null); } }} />}
        {showApiModal && (<div className="fixed inset-0 bg-black/60 z-[200] flex items-center justify-center p-4"><div className="bg-white w-full max-w-sm rounded-[32px] overflow-hidden shadow-2xl relative"><button onClick={() => setShowApiModal(false)} className="absolute top-4 right-4 p-2 bg-gray-100 rounded-full"><X size={20}/></button><ProfileTab apiKey={apiKey} setApiKey={setApiKey} showToast={showToast} isModal={true} onClose={() => setShowApiModal(false)} /></div></div>)}
      </div>
    </div>
  );
}