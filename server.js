const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");

// Load local .env without adding another runtime dependency.
// Node 20.6+ exposes process.loadEnvFile; the fallback keeps this project portable.
try {
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(path.join(__dirname, ".env"));
  } else {
    const envPath = path.join(__dirname, ".env");
    if (fs.existsSync(envPath)) {
      for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const i = trimmed.indexOf("=");
        if (i === -1) continue;
        const key = trimmed.slice(0, i).trim();
        let value = trimmed.slice(i + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
        if (!(key in process.env)) process.env[key] = value;
      }
    }
  }
} catch (err) {
  console.warn("Could not load .env:", err.message);
}

const PORT = process.env.PORT || 5001;
const SARVAM_API_KEY = process.env.SARVAM_API_KEY || "";
const PUBLIC = __dirname;

const db = {
  account: {
    maskedNumber: "XXXX XXXX 1234",
    balance: 25400,
    availableBalance: 25400,
    accountType: "Savings Account",
    ifsc: "SBIN0000000",
    branch: "SBI Main Branch (Demo)",
    status: "Active",
    nominee: "Registered",
    kyc: "Completed"
  },
  transactions: [
    { date: "14 Aug 2026", type: "Cash Deposit", amount: 5000, mode: "Branch" },
    { date: "12 Aug 2026", type: "UPI Payment", amount: -500, mode: "UPI" },
    { date: "10 Aug 2026", type: "ATM Withdrawal", amount: -2000, mode: "ATM" }
  ],
  branches: [
    { name: "SBI Main Branch (Demo)", address: "Civil Lines, Prayagraj (Demo)", timing: "10:00 AM–4:00 PM" },
    { name: "SBI City Branch (Demo)", address: "Katra, Prayagraj (Demo)", timing: "10:00 AM–4:00 PM" }
  ],
  atm: [
    { name: "SBI ATM (Demo)", address: "Civil Lines, Prayagraj (Demo)" }
  ]
};

const intentPatterns = [
  { 
    intent: "CHECK_BALANCE", 
    keys: [
      "balance", "bank balance", "account balance", "current balance", "available balance", 
      "remaining balance", "balance in my account", "how much money", "money in account", 
      "funds", "account funds", "check balance", "show balance", "tell balance",
      "बैंक बैलेंस", "खाते का बैलेंस", "अकाउंट बैलेंस", "खाते में कितने पैसे", "खाते में कितना पैसा", 
      "मेरा बैलेंस", "बैलेंस बताओ", "बैलेंस चेक करो", "खाते में पैसे कितने हैं", "मेरे खाते में कितनी राशि है",
      "mera balance", "account ka balance", "bank balance batao", "balance check karo", 
      "account mein kitne paise hain", "mere account mein kitna paisa hai", "balance kitna hai", "account ka paisa batao",
      "বেলেঞ্চ", "বেংকৰ বেলেঞ্চ", "একাউণ্টৰ বেলেঞ্চ", "বৰ্তমানৰ বেলেঞ্চ", "উপলব্ধ বেলেঞ্চ",
      "বাকী থকা বেলেঞ্চ", "মোৰ একাউণ্টত কিমান বেলেঞ্চ আছে", "কিমান টকা আছে", "একাউণ্টত থকা টকা",
      "ধন", "একাউণ্টৰ ধন", "বেলেঞ্চ চাওক", "বেলেঞ্চ দেখুৱাওক", "বেলেঞ্চ কওক",
      "ব্যালেন্স", "ব্যাংক ব্যালেন্স", "অ্যাকাউন্ট ব্যালেন্স", "বর্তমান ব্যালেন্স", "উপলব্ধ ব্যালেন্স",
      "বাকি ব্যালেন্স", "আমার অ্যাকাউন্টে কত ব্যালেন্স আছে", "কত টাকা আছে", "অ্যাকাউন্টে টাকা",
      "তহবিল", "অ্যাকাউন্টের টাকা", "ব্যালেন্স চেক করুন", "ব্যালেন্স দেখান", "ব্যালেন্স বলুন",
      "शिल्लक", "बँक शिल्लक", "खात्यातील शिल्लक", "सध्याची शिल्लक", "उपलब्ध शिल्लक",
      "उर्वरित शिल्लक", "माझ्या खात्यात किती शिल्लक आहे", "किती पैसे आहेत", "खात्यातील पैसे",
      "निधी", "खात्यातील निधी", "शिल्लक तपासा", "शिल्लक दाखवा", "शिल्लक सांगा",
      "બેલેન્સ", "બેંક બેલેન્સ", "ખાતાનું બેલેન્સ", "હાલનું બેલેન્સ", "ઉપલબ્ધ બેલેન્સ",
      "બાકી બેલેન્સ", "મારા ખાતામાં કેટલું બેલેન્સ છે", "કેટલા પૈસા છે", "ખાતામાં પૈસા",
      "ભંડોળ", "ખાતાના ભંડોળ", "બેલેન્સ ચેક કરો", "બેલેન્સ બતાવો", "બેલેન્સ જણાવો",
      "ಬ್ಯಾಲೆನ್ಸ್", "ಬ್ಯಾಂಕ್ ಬ್ಯಾಲೆನ್ಸ್", "ಖಾತೆಯ ಬ್ಯಾಲೆನ್ಸ್", "ಪ್ರಸ್ತುತ ಬ್ಯಾಲೆನ್ಸ್", "ಲಭ್ಯವಿರುವ ಬ್ಯಾಲೆನ್ಸ್",
      "ಉಳಿದ ಬ್ಯಾಲೆನ್ಸ್", "ನನ್ನ ಖಾತೆಯಲ್ಲಿ ಎಷ್ಟು ಬ್ಯಾಲೆನ್ಸ್ ಇದೆ", "ಎಷ್ಟು ಹಣ ಇದೆ", "ಖಾತೆಯಲ್ಲಿ ಹಣ",
      "ಹಣ", "ಖಾತೆಯ ಹಣ", "ಬ್ಯಾಲೆನ್ಸ್ ಪರಿಶೀಲಿಸಿ", "ಬ್ಯಾಲೆನ್ಸ್ ತೋರಿಸಿ", "ಬ್ಯಾಲೆನ್ಸ್ ತಿಳಿಸಿ",
      "بیلنس", "بینک بیلنس", "اکاؤنٹ بیلنس", "موجودہ بیلنس", "دستیاب بیلنس",
      "باقی بیلنس", "میٲن اکاؤنٹَس کِتھ بیلنس چھُ", "کِتھ پیسہ چھُ", "اکاؤنٹَس پیسہ",
      "رقم", "اکاؤنٹَس رقم", "بیلنس چیک کٔر", "بیلنس دِکھاو", "بیلنس بَتاو",
      "बेलेन्स", "बेङ्कनि बेलेन्स", "एकाउन्टनि बेलेन्स", "दानाय बेलेन्स", "मोननाय बेलेन्स",
      "बाकि बेलेन्स", "आंनि एकाउन्टआव बेसेबां बेलेन्स दं", "बेसेबां रां दं", "एकाउन्टआव रां",
      "रां", "एकाउन्टनि रां", "बेलेन्स नाय", "बेलेन्स दिन्थि", "बेलेन्स खोनासं",
      "बैलेंस", "बैंक दा बैलेंस", "खाते दा बैलेंस", "मौजूदा बैलेंस", "उपलब्ध बैलेंस",
      "बाकी बैलेंस", "मेरे खाते च किन्ना बैलेंस ऐ", "किन्ने पैसे न", "खाते च पैसे",
      "फंड", "खाते दे फंड", "बैलेंस चेक करो", "बैलेंस दस्सो", "बैलेंस दसो",
      "बैलेंस", "बैंक बैलेंस", "खाताक बैलेंस", "वर्तमान बैलेंस", "उपलब्ध बैलेंस",
      "बचत बैलेंस", "हमर खाता मे कतेक बैलेंस अछि", "कतेक पैसा अछि", "खाता मे पैसा",
      "धन", "खाताक धन", "बैलेंस जाँच करू", "बैलेंस देखाउ", "बैलेंस बताउ",
      "ബാലൻസ്", "ബാങ്ക് ബാലൻസ്", "അക്കൗണ്ട് ബാലൻസ്", "നിലവിലെ ബാലൻസ്", "ലഭ്യമായ ബാലൻസ്",
      "ബാക്കി ബാലൻസ്", "എന്റെ അക്കൗണ്ടിൽ എത്ര ബാലൻസ് ഉണ്ട്", "എത്ര പണമുണ്ട്", "അക്കൗണ്ടിലെ പണം",
      "ഫണ്ട്", "അക്കൗണ്ടിലെ ഫണ്ട്", "ബാലൻസ് പരിശോധിക്കുക", "ബാലൻസ് കാണിക്കുക", "ബാലൻസ് പറയുക",
      "ব্যালেন্স", "বেঙ্ককী ব্যালেন্স", "একাউন্টকী ব্যালেন্স", "মতমগী ব্যালেন্স", "ফংবা ব্যালেন্স",
      "অবশিষ্ট ব্যালেন্স", "ঐগী একাউন্টদা কত ব্যালেন্স লৈরি", "লুপা কত লৈরি", "একাউন্টদা লুপা",
      "শেন", "একাউন্টকী শেন", "ব্যালেন্স যেংউ", "ব্যালেন্স উত্পা", "ব্যালেন্স হায়বিয়ু",
      "ब्यालेन्स", "बैंक ब्यालेन्स", "खाता ब्यालेन्स", "हालको ब्यालेन्स", "उपलब्ध ब्यालेन्स",
      "बाँकी ब्यालेन्स", "मेरो खातामा कति ब्यालेन्स छ", "कति पैसा छ", "खातामा पैसा",
      "कोष", "खाताको कोष", "ब्यालेन्स जाँच गर्नुहोस्", "ब्यालेन्स देखाउनुहोस्", "ब्यालेन्स बताउनुहोस्",
      "ବାଲାନ୍ସ", "ବ୍ୟାଙ୍କ ବାଲାନ୍ସ", "ଆକାଉଣ୍ଟ ବାଲାନ୍ସ", "ବର୍ତ୍ତମାନ ବାଲାନ୍ସ", "ଉପଲବ୍ଧ ବାଲାନ୍ସ",
      "ବାକି ବାଲାନ୍ସ", "ମୋ ଆକାଉଣ୍ଟରେ କେତେ ବାଲାନ୍ସ ଅଛି", "କେତେ ଟଙ୍କା ଅଛି", "ଆକାଉଣ୍ଟରେ ଟଙ୍କା",
      "ପାଣ୍ଠି", "ଆକାଉଣ୍ଟର ପାଣ୍ଠି", "ବାଲାନ୍ସ ଯାଞ୍ଚ କରନ୍ତୁ", "ବାଲାନ୍ସ ଦେଖାନ୍ତୁ", "ବାଲାନ୍ସ କୁହନ୍ତୁ",
      "ਬੈਲੈਂਸ", "ਬੈਂਕ ਬੈਲੈਂਸ", "ਖਾਤੇ ਦਾ ਬੈਲੈਂਸ", "ਮੌਜੂਦਾ ਬੈਲੈਂਸ", "ਉਪਲਬਧ ਬੈਲੈਂਸ",
      "ਬਾਕੀ ਬੈਲੈਂਸ", "ਮੇਰੇ ਖਾਤੇ ਵਿੱਚ ਕਿੰਨਾ ਬੈਲੈਂਸ ਹੈ", "ਕਿੰਨੇ ਪੈਸੇ ਹਨ", "ਖਾਤੇ ਵਿੱਚ ਪੈਸੇ",
      "ਫੰਡ", "ਖਾਤੇ ਦੇ ਫੰਡ", "ਬੈਲੈਂਸ ਚੈੱਕ ਕਰੋ", "ਬੈਲੈਂਸ ਦਿਖਾਓ", "ਬੈਲੈਂਸ ਦੱਸੋ",
      "सन्तुलनम्", "बैंकसन्तुलनम्", "खातासन्तुलनम्", "वर्तमानसन्तुलनम्", "उपलब्धसन्तुलनम्",
      "अवशिष्टसन्तुलनम्", "मम खाते कियत् सन्तुलनम् अस्ति", "कियत् धनम् अस्ति", "खाते धनम्",
      "धनराशिः", "खातस्य धनराशिः", "सन्तुलनं परीक्षताम्", "सन्तुलनं दर्शयतु", "सन्तुलनं कथयतु",
      "ब्यालेन्स", "बैंक रेयाः ब्यालेन्स", "खाता रेयाः ब्यालेन्स", "नितोगोक् ब्यालेन्स", "उपलब्ध ब्यालेन्स",
      "बाकी ब्यालेन्स", "इञाः खाता रे तिनाः ब्यालेन्स मेना", "तिनाः टका मेना", "खाता रे टका",
      "टका", "खाता रेयाः टका", "ब्यालेन्स जाँच मे", "ब्यालेन्स उदुक् मे", "ब्यालेन्स उदुक् मे",
      "بيلنس", "بينڪ بيلنس", "کاتي جو بيلنس", "موجوده بيلنس", "دستياب بيلنس",
      "باقي بيلنس", "منهنجي کاتي ۾ ڪيترو بيلنس آهي", "ڪيترا پئسا آهن", "کاتي ۾ پئسا",
      "رقم", "کاتي جي رقم", "بيلنس چيڪ ڪريو", "بيلنس ڏيکاريو", "بيلنس ٻڌايو",
      "பேலன்ஸ்", "வங்கி பேலன்ஸ்", "கணக்கு பேலன்ஸ்", "தற்போதைய பேலன்ஸ்", "கிடைக்கக்கூடிய பேலன்ஸ்",
      "மீதமுள்ள பேலன்ஸ்", "என் கணக்கில் எவ்வளவு பேலன்ஸ் உள்ளது", "எவ்வளவு பணம் உள்ளது", "கணக்கில் பணம்",
      "நிதி", "கணக்கு நிதி", "பேலன்ஸை சரிபார்க்கவும்", "பேலன்ஸைக் காட்டவும்", "பேலன்ஸ் சொல்லுங்கள்",
      "బ్యాలెన్స్", "బ్యాంక్ బ్యాలెన్స్", "ఖాతా బ్యాలెన్స్", "ప్రస్తుత బ్యాలెన్స్", "అందుబాటులో ఉన్న బ్యాలెన్స్",
      "మిగిలిన బ్యాలెన్స్", "నా ఖాతాలో ఎంత బ్యాలెన్స్ ఉంది", "ఎంత డబ్బు ఉంది", "ఖాతాలో డబ్బు",
      "నిధులు", "ఖాతా నిధులు", "బ్యాలెన్స్ చెక్ చేయండి", "బ్యాలెన్స్ చూపించండి", "బ్యాలెన్స్ చెప్పండి",
      "بیلنس", "بینک بیلنس", "اکاؤنٹ بیلنس", "موجودہ بیلنس", "دستیاب بیلنس",
      "باقی بیلنس", "میرے اکاؤنٹ میں کتنا بیلنس ہے", "کتنے پیسے ہیں", "اکاؤنٹ میں پیسے",
      "رقم", "اکاؤنٹ کی رقم", "بیلنس چیک کریں", "بیلنس دکھائیں", "بیلنس بتائیں"
    ] 
  },
  { 
    intent: "ACCOUNT_NUMBER", 
    keys: [
      "account number", "account no", "a/c number", "khata number", "खाता नंबर", "खाता संख्या", 
      "account details", "खाते का नंबर", "अकाउंट नंबर", "खाते me number", "खाते में नंबर",
      "একাউণ্ট নম্বৰ", "একাউণ্ট নং", "অ্যাকাউন্ট নম্বর", "অ্যাকাউন্ট নং", "खाते क्रमांक", 
      "खाता नंबर", "ખાતા નંબર", "ખાતા નં", "ಖಾತೆ ಸಂಖ್ಯೆ", "ಖಾತೆ નં", "اکاؤنٹ نمبر", 
      "एकाउन्ट नम्बर", "खाता नंबर", "खाता नम्बर", "അക്കൗണ്ട് നമ്പർ", "একাউন্ট নম্বর", 
      "खाता नम्बर", "ଆକାଉଣ୍ଟ ନମ୍ବର", "ਖਾਤਾ ਨੰਬਰ", "खातासंख्या", "खाता नम्बर", "کاتي جو نمبر", 
      "கணக்கு எண்", "ఖాతా సంఖ్య", "ఖాతా నంబర్"
    ] 
  },
  { 
    intent: "MINI_STATEMENT", 
    keys: [
      "transaction history", "transaction details", "transactions", "past transactions", "recent transactions", 
      "previous transactions", "account activity", "transaction record", "payment history", "payment transactions", 
      "money transferred", "money received", "debit transactions", "credit transactions", "account statement", 
      "mini statement", "recent payments", "लेनदेन इतिहास", "लेनदेन", "लेनदेन की जानकारी", 
      "पिछले लेनदेन", "हाल के लेनदेन", "खाते की गतिविधि", "भुगतान इतिहास", "पैसे का लेनदेन", 
      "खाते का विवरण", "मिनी स्टेटमेंट", "पिछले भुगतान", "transaction history dikhao", "transactions batao", 
      "mere transactions kya hain", "last transactions dikhao", "recent transaction", "pichle transactions", 
      "account ki history", "payment history dikhao", "mini statement chahiye", "account statement chahiye", 
      "maine kaha kaha payment ki", "paise kab transfer hue", "mini-statement", "statement", "लेन-देन", 
      "ट्रांजैक्शन", "स्टेटमेंट", "Show transaction statement", "শেষ লেনদেন", "লেনদেন",
      "লেনদেনৰ ইতিবৃত্ত", "মিনি ষ্টেটমেণ্ট", "লেনদেনের ইতিহাস", "মিনি স্টেটমেন্ট", "व्यवहारांचा इतिहास", 
      "मिनी स्टेटमेंट", "વ્યવહારનો ઇતિહાસ", "મિની સ્ટેટમેન્ટ", "లావాదేవీల చరిత్ర", "మిని స్టేట్‌మెంట్", 
      "பரிவர்த்தனை வரலாறு", "மினி ஸ்டேட்மென்ட்", "ഇടപാട് ചരിത്രം", "മിനി സ്റ്റേറ്റ്മെന്റ്",
      "ٹرانزیکشن ہسٹری", "منی اسٹیٹمنٹ", "ٹرانزیکشن ہسٹری", "لین دین ہسٹری"
    ] 
  },
  { 
    intent: "BANK_TIMINGS", 
    keys: [
      "bank timing", "bank timings", "bank hours", "when bank open", "when bank close", "bank open", 
      "bank closed", "bank kab khulta", "bank kab band", "bank kab tak", "बैंक कब", "बैंक कितने बजे", 
      "बैंक खुला", "बैंक बंद", "बैंक टाइमिंग", "बैंक का समय", "ব্যাংক কখন খোলে", "ব্যাংক কখন বন্ধ",
      "বেংকৰ সময়", "বেংক কেতিয়া খোলে", "ব্যাংকের সময়", "ব্যাংক কখন খোলে", "बँकेची वेळ", "बँक कधी उघडते", 
      "બેંકનો સમય", "બેંક ક્યારે ખુલશે", "ಬ್ಯಾಂಕ್ ಸಮಯ", "ಬ್ಯಾಂಕ್ ಯಾವಾಗ ತೆರೆಯುತ್ತದೆ", "బ్యాంకు సమయాలు", 
      "బ్యాంకు ఎప్పుడు తెరుస్తారు", "வங்கி நேரம்", "வங்கி எப்போது திறக்கும்", "ബാങ്ക് സമയം", 
      "ബാങ്ക് എപ്പോൾ തുറക്കും", "بینک کے اوقات", "بینک کب کھلے گا"
    ] 
  },
  { 
    intent: "NEARBY_BRANCH", 
    keys: [
      "nearby branch", "nearest branch", "bank branch near me", "nearest bank", "find bank branch", 
      "branch near me", "nearby bank", "closest branch", "nearest bank branch", "bank location", 
      "branch location", "पास का बैंक", "पास की शाखा", "नजदीकी बैंक शाखा", "सबसे नजदीकी बैंक", 
      "मेरे पास बैंक", "बैंक की नजदीकी शाखा", "बैंक शाखा कहां है", "पास में बैंक कहां है", 
      "mere paas bank kahan hai", "nearest bank kahan hai", "nearby branch batao", "mere paas branch kahan hai", 
      "sabse paas wali branch", "mere aas paas bank", "nearest branch batao", "bank kahan hai", 
      "aas paas bank", "नजदीक बैंक", "पास वाली शाखा", "नज़दीकी बैंक", "নিকটবর্তী ব্যাংক",
      "ওচৰৰ শাখা", "কাছাকাছি শাখা", "जवळची शाखा", "નજીકની શાખા", "ಹತ್ತಿರದ ಶಾಖೆ", "సమీప శాఖ", 
      "அருகிலுள்ள கிளை", "അടുത്തുള്ള ബ്രാഞ്ച്", "قریب ترین برانچ", "قریبی بینک"
    ] 
  },
  { 
    intent: "ATM", 
    keys: [
      "atm near", "nearest atm", "cash machine", "atm", "एटीएम", "एटीएम पास", "नजदीकी एटीएम", "निकটবর্তী এটিএম",
      "ওচৰৰ এটিএম", "কাছাকাছি এটিএম", "जवळचे एटीएम", "નજીકનું એટીએમ", "ಹತ್ತಿರದ ಎಟಿಎಂ", "సమీప ఏటీఎం", 
      "அருகிலுள்ள ஏடிஎம்", "അടുത്തുള്ള എടിഎം", "قریب ترین اے ٹی ایم"
    ] 
  },
  { 
    intent: "IFSC", 
    keys: [
      "ifsc", "ifsc code", "branch code", "आईएफएससी", "आईएफएससी कोड", "ifsc बताओ", "আইএফএছচি ক'ড", 
      "আইএফএসসি কোড", "आयएफएससी कोड", "આઈએફએસસી કોડ", "ಐಎಫ್‌എಸ್‌ಸಿ ಕೋಡ್", "ఐఎఫ్ఎస్సి కోడ్", 
      "ஐஎஃப்எஸ்சி குறியீடு", "ഐഎഫ്എസ്സി കോഡ്", "آئی ایف ایس سی کوڈ"
    ] 
  },
  { 
    intent: "ACCOUNT_TYPE", 
    keys: [
      "account type", "which account", "savings account", "current account", "खाता प्रकार", "सेविंग अकाउंट", 
      "बचत खाता", "करंट अकाउंट", "একাউণ্টৰ প্ৰকাৰ", "অ্যাকাউন্টের ধরন", "खात्याचा प्रकार", "ખાતાનો પ્રકાર", 
      "ಖಾತೆಯ ধরন", "ఖాతా రకం", "கணக்கு வகை", "അക്കൗണ്ട് തരം", "اکاؤنٹ کی قسم"
    ] 
  },
  { 
    intent: "MAX_BALANCE", 
    keys: [
      "maximum balance", "max balance", "maximum amount", "how much can i keep", "how much money can i keep", 
      "account me maximum", "अधिकतम बैलेंस", "ज्यादा से ज्यादा पैसा", "अधिकतम राशि", "कितना पैसा रख सकता", 
      "kitna balance rakh sakta", "সৰ্বোচ্চ বেলেঞ্চ", "সর্বোচ্চ ব্যালেন্স", "मर्यादित शिल्लक", 
      "મહત્તમ બેલેન્સ", "ಗರಿಷ್ಠ ಬ್ಯಾಲೆನ್ಸ್", "గరిష్ట బ్యాలెన్స్", "அதிகபட்ச பேலன்ஸ்", "പരമാവധി ബാലൻസ്",
      "زیادہ سے زیادہ بیلنس"
    ] 
  },
  { 
    intent: "MINIMUM_BALANCE", 
    keys: [
      "minimum balance", "min balance", "minimum amount", "minimum balance required", "न्यूनतम बैलेंस", 
      "minimum balance कितना", "कम से कम कितना", "minimum kitna", "নূন্যতম বেলেঞ্চ", "সর্বনিম্ন ব্যালেন্স", 
      "किमान शिल्लक", "ન્યૂનતમ બેલેન્સ", "ಕನಿಷ್ಠ ಬ್ಯಾಲೆನ್ಸ್", "కనీస బ్యాలెన్స్", "குறைந்தபட்ச பேலன்ஸ்", 
      "കുറഞ്ഞ ബാലൻസ്", "کم سے کم بیلنس"
    ] 
  },
  { 
    intent: "UPI_FAILED", 
    keys: [
      "upi failed", "upi failure", "upi fail", "upi payment failed", "upi payment nahi hua", "upi नहीं हुआ", 
      "upi फेल", "यूपीआई फेल", "यूपीआई काम नहीं", "upi transaction failed", "ইউপিআই ব্যৰ্থ", "ইউপিআই ব্যর্থ", 
      "यूपीआय अपयशी", "યુપીઆઈ નિષ્ફળ", "ಯುಪಿಐ ವಿಫಲವಾಗಿದೆ", "యూపీఐ విఫలమైంది", "யுபிஐ தோல்வி", 
      "യുപിഐ പരാജയപ്പെട്ടു", "یو پی آئی فیل ہو گیا"
    ] 
  },
  { 
    intent: "UPI_PENDING", 
    keys: [
      "upi pending", "payment pending", "transaction pending", "upi pending hai", "payment atka", 
      "पेमेंट पेंडिंग", "लेनदेन लंबित", "upi लंबित", "পেন্ডিং পৰি আছে", "পেন্ডিং রয়েছে", "प्रलंबित", 
      "પેન્ડિંગ છે", "ಪೆಂಡಿಂಗ್‌ನಲ್ಲಿದೆ", "పెండింగ్‌లో ఉంది", "நிலுவையில் உள்ளது", "പെൻഡിംഗ് ആണ്",
      "پینڈنگ ہے"
    ] 
  },
  { 
    intent: "UPI_NOT_RECEIVED", 
    keys: [
      "money not received", "payment not received", "upi money not received", "paisa nahi mila", 
      "पैसा नहीं मिला", "payment नहीं मिला", "upi पैसा नहीं आया", "पैसा कट गया लेकिन सामने वाले को नहीं मिला", 
      "account से पैसा कट गया", "सामने वाले को पैसा नहीं मिला", "money deducted but not received", 
      "debited but recipient not received", "টকা পোৱা নাই", "টাকা পাওয়া যায়নি", "पैसे मिळाले नाहीत", 
      "પૈસા મળ્યા નથી", "ಹಣ ಬಂದಿಲ್ಲ", "డబ్బులు అందలేదు", "பணம் வரவில்லை", "പണം ലഭിച്ചില്ല", 
      "پیسے نہیں ملے"
    ] 
  },
  { 
    intent: "ATM_CASH_NOT_RECEIVED", 
    keys: [
      "cash not received", "atm cash not received", "cash not dispensed", "atm se paisa nahi nikla", 
      "atm cash नहीं मिला", "एटीएम से पैसा नहीं निकला", "atm ने cash नहीं दिया", "एटीएम ने पैसा नहीं दिया", 
      "atm से पैसा नहीं मिला लेकिन account से कट गया", "cash नहीं मिला account debit", "নগদ টকা ওলোৱা নাই", 
      "নগদ টাকা পাওয়া যায়নি", "एटीएममधून पैसे आले नाहीत", "એટીએમમાંથી કેશ ન નીકળી", "ಎಟಿಎಂನಿಂದ ಹಣ ಬರಲಿಲ್ಲ", 
      "ఏటీఎం నుండి నగదు రాలేదు", "ஏடிஎம்மில் பணம் வரவில்லை", "എടിഎമ്മിൽ നിന്ന് പണം വന്നില്ല", 
      "اے ٹی ایم سے کیش نہیں نکلا"
    ] 
  },
  { 
    intent: "CARD_BLOCK", 
    keys: [
      "block my card", "card block", "debit card block", "card blocked", "card kho gaya", "card lost", 
      "card chori", "debit card lost", "कार्ड ब्लॉक", "कार्ड खो गया", "एटीएम कार्ड खो गया", 
      "डेबिट कार्ड ब्लॉक", "मेरा card खो गया", "मेरा debit card खो गया", "card चोरी हो गया", "card गुम हो गया",
      "কাৰ্ড ব্লক কৰক", "কার্ড ব্লক করুন", "कार्ड ब्लॉक करा", "કાર્ડ બ્લોક કરો", "ಕಾರ್ಡ್ ಬ್ಲಾಕ್ ಮಾಡಿ", 
      "కార్డ్ బ్లాక్ చేయండి", "கார்டை பிளாக் செய்யவும்", "കാർഡ് ബ്ലോക്ക് ചെയ്യുക", "کارڈ بلاک کریں"
    ] 
  },
  { 
    intent: "PIN", 
    keys: [
      "forgot pin", "pin forgot", "pin reset", "change pin", "atm pin", "pin भूल", "पिन भूल गया", 
      "पिन बदलना", "एटीएम पिन", "pin reset", "পিন পাহৰিলো", "পিন ভুলে গেছি", "पिन विसरलो", 
      "પિન ભૂલી ગયો", "ಪಿನ್ ಮರೆತಿದ್ದೇನೆ", "పిన్ మర్చిపోయాను", "பின் மறந்துவிட்டது", "പിൻ മറന്നു",
      "پن بھول گیا"
    ] 
  },
  { 
    intent: "KYC", 
    keys: [
      "kyc", "kyc status", "kyc update", "know your customer", "केवाईसी", "kyc अपडेट", "केवाईसी स्टेटस", 
      "kyc process", "kyc procedure", "complete kyc", "do kyc", "kyc verification", "how to complete kyc", 
      "kyc registration", "kyc requirements", "kyc verification process", "केवाईसी प्रक्रिया", "केवाईसी कैसे करें", 
      "केवाईसी पूरी करना", "केवाईसी सत्यापन", "केवाईसी की प्रक्रिया", "केवाईसी कैसे पूरी करें", "kyc kaise kare", 
      "kyc ka process", "kyc complete kaise kare", "kyc karni hai", "kyc update karni hai", 
      "kyc verification kaise hoga", "kyc kaise complete hogi", "kyc ke liye kya karna hai", "কেৱাইচি", 
      "কেওয়াইসি", "केवायसी", "કેવાયસી", "ಕೆವೈಸಿ", "కేవైసీ", "கேஒய்சி", "കെവൈസി", "کے وائی سی"
    ] 
  },
  { 
    intent: "NOMINEE", 
    keys: [
      "nominee", "nomination", "नॉमिनी", "नामिनी", "nominee add", "nominee change", "নমিনী", "মনোনীত ব্যক্তি", 
      "वारसदार", "નોમિની", "ನಾಮಿನಿ", "నామినీ", "நாமினி", "നോമിനി", "نامزد"
    ] 
  },
  { 
    intent: "CHEQUE", 
    keys: [
      "cheque", "check book", "chequebook", "cheque book", "चेक", "चेकबुक", "चेक बुक", "চেক", "চেকবুক", 
      "ચેકબુક", "ಚೆಕ್ ಬುಕ್", "చెక్కు పుస్తకం", "செக் புக்", "ചെക്ക് ബുക്ക്", "چیک بک"
    ] 
  },
  { 
    intent: "CASH_DEPOSIT", 
    keys: [
      "cash deposit", "deposit cash", "cash जमा", "नकद जमा", "पैसा जमा", "cash deposit kaise", 
      "নগদ জমা", "নগদ টাকা জমা", "रोख जमा", "રોકડ જમા", "నగదు జమ", "பணம் செலுத்துதல்", "പണം നിക്ഷേപിക്കുക",
      "کیش جمع کروانا"
    ] 
  },
  { 
    intent: "CASH_WITHDRAWAL", 
    keys: [
      "cash withdrawal", "withdraw cash", "paisa nikalo", "cash निकालना", "नकद निकाल", "cash withdrawal kaise", 
      "টকা উলিওৱা", "টাকা তোলা", "पैसे काढणे", "રોકડ ઉપાડ", "నగదు ઉપసంహరణ", "பணம் எடுப்பது", 
      "പണം പിൻവലിക്കൽ", "کیش نکالنا"
    ] 
  },
  { 
    intent: "CARD_LIMIT", 
    keys: [
      "card limit", "debit card limit", "atm limit", "cash withdrawal limit", "card transaction limit", 
      "कार्ड लिमिट", "एटीएम लिमिट", "निकासी सीमा", "কাৰ্ডৰ সীমা", "কার্ডের সীমা", "કાર્ડની મર્યાદા", 
      "ಕಾರ್ಡ್ ಪರಿಮಿತಿ", "కార్డ్ పరిమితి", "கார்டு வரம்பு", "കാർഡ് ലിമിറ്റ്", "کارڈ کی حد"
    ] 
  },
  { 
    intent: "TRANSFER_LIMIT", 
    keys: [
      "transfer limit", "upi limit", "fund transfer limit", "daily transfer", "ट्रांसफर लिमिट", 
      "यूपीआई लिमिट", "एक दिन में कितना ट्रांसफर", "ট্ৰান্সফাৰ সীমা", "ট্রান্সফার সীমা", "ટ્રાન્સફર મર્યાદા", 
      "ವರ್ಗಾವಣೆ ಪರಿಮಿತಿ", "బదిలీ పరిమితి", "பரிமாற்ற வரம்பு", "ട്രാൻസ്ഫർ ലിമിറ്റ്", "ٹرانسفر کی حد"
    ] 
  },
  { 
    intent: "CHARGES", 
    keys: [
      "charges", "bank charges", "fees", "fee", "atm charges", "sms charges", "service charge", 
      "शुल्क", "चार्ज", "बैंक चार्ज", "फीस", "एटीएम चार्ज", "মাচুল", "ফি", "शुल्क", "ચાર્જ", 
      "ಶುಲ್ಕ", "రుసుము", "కటణములు", "கட்டணம்", "ചാർജുകൾ", "چارجز", "فیس"
    ] 
  },
  { 
    intent: "INTEREST", 
    keys: [
      "interest rate", "savings interest", "interest on savings", "ब्याज", "ब्याज दर", "savings interest rate", 
      "fd interest", "সুদৰ হাৰ", "সুদের হার", "व्याज दर", "વ્યાજ દર", "ಬಡ್ಡಿ ದರ", "వడ్డీ రేటు", 
      "வட்டி விகிதம்", "പലിശ നിരക്ക്", "سود کی شرح"
    ] 
  },
  { 
    intent: "FD", 
    keys: [
      "fixed deposit", "fd", "term deposit", "फिक्स्ड डिपॉजिट", "एफडी", "मुदत ठेव", "ফিক্সড ডিপোজিট", 
      "ફિક્સ ડિપોઝિટ", "ಫಿಕ್ಸ್ಡ್ ಡೆಪಾಸಿಟ್", "ఫిక్స్డ్ డిపాజిట్", "ஃபிக்ஸட் டெபாசிட்", "ഫിക്സഡ് ഡെപ്പോസിറ്റ്", 
      "فکسڈ ڈیپازٹ"
    ] 
  },
  { 
    intent: "LOAN", 
    keys: [
      "loan", "home loan", "personal loan", "education loan", "car loan", "लोन", "ऋण", "होम लोन", "पर्सनल लोन", 
      "loan application", "apply for loan", "loan apply", "how to get a loan", "loan application process", 
      "loan procedure", "how to apply for loan", "loan request", "loan registration", "loan eligibility", 
      "loan process", "borrow money", "लोन के लिए आवेदन", "ऋण के लिए आवेदन", "लोन कैसे लें", 
      "लोन के लिए आवेदन कैसे करें", "लोन की प्रक्रिया", "लोन कैसे मिलेगा", "लोन के लिए अप्लाई", "ऋण प्रक्रिया", 
      "loan ke liye apply kaise kare", "loan kaise milega", "loan ka process kya hai", "loan ke liye kya karna hai", 
      "loan apply karna hai", "loan lena hai", "loan kaise le sakte hain", "loan application kaise kare", 
      "ঋণ", "ঋণৰ বাবে আবেদন", "ঋণের জন্য আবেদন", "कर्ज", "લોન", "સાધન લોન", "ಸಾಲ", "రుణం", "కార్ రుణం", 
      "கடன்", "വായ്പ", "لون", "قرضہ"
    ] 
  },
  { 
    intent: "DEBIT_CARD_DOCUMENTS", 
    keys: [
      "debit card documents", "documents for debit card", "debit card required documents", 
      "documents needed for debit card", "debit card KYC documents", "debit card application documents", 
      "proof required for debit card", "डेबिट कार्ड के लिए दस्तावेज", "डेबिट कार्ड के जरूरी दस्तावेज", 
      "डेबिट कार्ड के लिए कौन से कागज", "डेबिट कार्ड के लिए क्या चाहिए", "डेबिट कार्ड के कागजात", 
      "debit card ke liye documents", "debit card ke liye kya chahiye", "debit card ke liye kaun se documents", 
      "debit card ke papers", "debit card application ke documents", "debit card ke liye kya lagega", 
      "ડેબિટ કાર્ડ માટે દસ્તાવેજો", "ಡೆಬಿಟ್ ಕಾರ್ಡ್ ದಾಖಲೆಗಳು", "డెబిట్ కార్డ్ పత్రాలు", "டெபிட் கார்டு ஆவணங்கள்", 
      "ഡെബിറ്റ് കാർഡ് രേഖകൾ", "ڈیبٹ کارڈ کی دستاویزات"
    ] 
  },
  { 
    intent: "LOAN_EMI", 
    keys: [
      "emi", "loan emi", "emi date", "emi amount", "ईएमआई", "emi कब", "loan payment", "ইএমআই", 
      "ઈએમઆઈ", "ಈಎಮ್‌ಐ", "ఈఎమ్‌ఐ", "இஎம்ஐ", "ഇഎംഐ", "ای ایم آئی"
    ] 
  },
  { 
    intent: "MOBILE_BANKING", 
    keys: [
      "mobile banking", "mobile app", "sbi app", "online banking", "net banking", "योनो", "मोबाइल बैंकिंग", 
      "नेट बैंकिंग", "online banking", "মোবাইল বেংকিং", "মোবাইল ব্যাংকিং", "મોબાઇલ બેન્કિંગ", 
      "ಮೊಬೈಲ್ ಬ್ಯಾಂಕಿಂಗ್", "మొబైల్ బ్యాంకింగ్", "மொபைல் பேங்கிங்", "മൊബൈൽ ബാങ്കിംഗ്", "موبائل بینکنگ"
    ] 
  },
  { 
    intent: "PASSWORD", 
    keys: [
      "forgot password", "password reset", "net banking password", "login password", "पासवर्ड भूल", 
      "पासवर्ड बदल", "password reset", "পাছৱৰ্ড পাহৰিলো", "পাসওয়ার্ড ভুলে গেছি", "પાસવર્ડ ભૂલી ગયા", 
      "ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿದೆ", "పాస్‌వర్డ్ మర్చిపోయాను", "கடவுச்சொல்லை மறந்துவிட்டேன்", "പാസ്‌വേഡ് മറന്നു", 
      "پاس ورڈ بھول گیا"
    ] 
  },
  { 
    intent: "FRAUD", 
    keys: [
      "fraud", "scam", "scammed", "unauthorized transaction", "unknown transaction", "fraud transaction", 
      "धोखा", "फ्रॉड", "अनजान ट्रांजैक्शन", "अनधिकृत लेनदेन", "scam", "প্ৰতাৰণা", "প্রতারণা", 
      "फसवणूक", "છેતરપિંડી", "ವಂಚನೆ", "మోసం", "மோசடி", "തട്ടിപ്പ്", "دھوکہ دہی"
    ] 
  },
  { 
    intent: "COMPLAINT", 
    keys: [
      "complaint", "complain", "grievance", "customer care", "complaint register", "शिकायत", "शिकायत दर्ज", 
      "कस्टमर केयर", "অভিযোগ", "तक्रार", "ફરિયાદ", "ದೂರು", "ఫిర్యాదు", "புகார்", "പരാതി", "شکایت"
    ] 
  },
  { 
    intent: "ACCOUNT_STATUS", 
    keys: [
      "account status", "account active", "account dormant", "dormant account", "खाता सक्रिय", "खाता बंद", 
      "डॉर्मेंट अकाउंट", "একাউণ্টৰ স্থিতি", "অ্যাকাউন্টের অবস্থা", "ખાતાની સ્થિતિ", "ಖಾತೆಯ ಸ್ಥಿತಿ", 
      "ఖాతా స్థితి", "கணக்கு நிலை", "അക്കൗണ്ട് അവസ്ഥ", "اکاؤنٹ کی صورتحال"
    ] 
  },
  { 
    intent: "BANK_DETAILS", 
    keys: [
      "bank details", "about sbi", "sbi kya hai", "bank head", "chairman", "who is chairman", 
      "एसबीआई क्या है", "बैंक के बारे में", "બેંક વિગતો", "ಬ್ಯಾಂಕ್ ವಿವರಗಳು", "బ్యాంక్ వివరాలు", 
      "வங்கி వివరங்கள்", "ബാങ്ക് വിവരങ്ങൾ", "بینک کی تفصیلات"
    ] 
  },
  { 
    intent: "SATURDAY_BANK", 
    keys: [
      "saturday bank", "saturday branch", "saturday open", "saturday closed", "saturday working", 
      "शनिवार बैंक", "शनिवार को बैंक", "शनिवार बैंक खुला", "शनिवार बंद", "शनिवार को शाखा", "शनिवार काम", 
      "2nd saturday", "2nd शनिवार", "दूसरा शनिवार", "4th saturday", "4th शनिवार", "चौथा शनिवार", 
      "first saturday", "पहला शनिवार", "third saturday", "तीसरा शनिवार", "fifth saturday", "पांचवा शनिवार", 
      "শনিবাৰে বেংক", "শনিবার ব্যাংক", "શનિવારે બેંક", "ಶನಿವಾರ ಬ್ಯಾಂಕ್", "శనివారం బ్యాంక్", "சனிக்கிழமை வங்கி", 
      "ശനിയാഴ്ച ബാങ്ക്", "ہفتہ کو بینک"
    ] 
  },
  { 
    intent: "SUNDAY_BANK", 
    keys: [
      "sunday bank", "sunday branch", "sunday open", "sunday closed", "रविवार बैंक", "रविवार को बैंक", 
      "रविवार बंद", "रविवार शाखा", "দেওবাৰে বেংক", "রবিবার ব্যাংক", "રવિવારે બેંક", "భానువారం బ్యాంక్", 
      "ஞாயிற்றுக்கிழமை வங்கி", "ഞായറാഴ്ച ബാങ്ക്", "اتوار کو بینک"
    ] 
  },
  { 
    intent: "TODAY_BANK", 
    keys: [
      "is bank open today", "bank open today", "today bank", "aaj bank khula", "aaj bank band", 
      "आज बैंक खुला", "आज बैंक बंद", "आज शाखा खुली", "आज बैंक की छुट्टी", "আজি বেংক খোলা নে", 
      "আজ কি ব্যাংক খোলা", "આજે બેંક ખુલ્લી છે", "ಇಂದು ಬ್ಯಾಂಕ್ ತೆರೆದಿದೆಯೇ", "ఈరోజు బ్యాంక్ తెరిచి ఉందా", 
      "இன்று வங்கி திறந்திருக்கிறதா", "ഇന്ന് ബാങ്ക് തുറക്കുമോ", "کیا آج بینک کھلا ہے"
    ] 
  },
  { 
    intent: "HOLIDAY_BANK", 
    keys: [
      "bank holiday", "bank holidays", "holiday list", "bank holiday list", "बैंक की छुट्टी", 
      "बैंक छुट्टी", "बैंक हॉलिडे", "छुट्टियों की सूची", "holiday कब", "bank holiday calendar", 
      "bank closed", "is bank open", "is bank closed", "bank working days", "bank holidays this month", 
      "bank holidays this year", "next bank holiday", "बैंक की छुट्टियां", "बैंक कब बंद है", 
      "बैंक आज खुला है", "बैंक कल खुला है", "बैंक की छुट्टियों की सूची", "बैंक के कार्य दिवस", 
      "अगली बैंक छुट्टी", "bank ki chutti", "bank ki holidays", "bank kab band hai", "bank aaj khula hai", 
      "bank kal khula hai", "bank ki holiday list", "next bank holiday kab hai", "bank mein chutti kab hai", 
      "বেংক বন্ধৰ তালিকা", "ব্যাংক ছুটির তালিকা", "બેંક રજાઓની યાદી", "ಬ್ಯಾಂಕ್ ರಜಾದಿನಗಳು", 
      "బ్యాంక్ సెలవుల జాబితా", "வங்கி விடுமுறை பட்டியல்", "ബാങ്ക് അവധി ദിനങ്ങൾ", "بینک کی تعطیلات"
    ] 
  },
  { 
    intent: "BRANCH_LUNCH", 
    keys: [
      "bank lunch time", "branch lunch", "lunch time bank", "bank me lunch", "bank lunch break", 
      "बैंक में लंच", "लंच टाइम", "बैंक का लंच टाइम", "branch lunch break", "બેંક લંચ ટાઇમ", 
      "ಬ್ಯಾಂಕ್ ಊಟದ ಸಮಯ", "బ్యాంక్ లంచ్ సమయం", "வங்கி மதிய உணவு நேரம்", "ബാങ്ക് ഉച്ചഭക്ഷണ സമയം", 
      "بینک لنچ کا وقت"
    ] 
  },
  { 
    intent: "ACCOUNT_OPENING", 
    keys: [
      "open account", "new account", "account opening", "open savings account", "नया खाता", 
      "खाता खोलना", "खाता खोलना है", "savings account खोलना", "नया सेविंग अकाउंट", 
      "documents for account opening", "account opening documents", "documents required to open account", 
      "required documents", "documents needed for new account", "proof required for account", 
      "identity proof", "address proof", "KYC documents for account opening", "what documents do I need", 
      "खाता खोलने के लिए दस्तावेज", "अकाउंट खोलने के दस्तावेज", "खाता खोलने के लिए कौन से कागज", 
      "खाता खोलने के लिए क्या चाहिए", "जरूरी दस्तावेज", "कौन से दस्तावेज चाहिए", "पहचान प्रमाण", 
      "पता प्रमाण", "खाता खोलने के लिए कागजात", "account kholne ke liye documents", 
      "account opening ke liye kya chahiye", "account kholne ke liye kaun se documents", 
      "account opening documents kya hain", "kaun se papers lagenge", "account kholne ke liye kya documents lagenge", 
      "new account ke liye documents", "নতুন একাউণ্ট খোলা", "নতুন অ্যাকাউন্ট খোলা", "નવું ખાતું ખોલાવવું", 
      "ಹೊಸ ಖಾತೆ ತೆರೆಯುವುದು", "కొత్త ఖాతా తెరవడం", "புதிய கணக்கு தொடங்குதல்", "പുതിയ അക്കൗണ്ട് തുറക്കൽ", 
      "نیا اکاؤنٹ کھولنا"
    ] 
  },
  { 
    intent: "CREDIT_CARD_DOCUMENTS", 
    keys: [
      "credit card documents", "documents for credit card", "credit card required documents", 
      "documents needed for credit card", "credit card KYC documents", "proof required for credit card", 
      "credit card application documents", "what documents for credit card", "क्रेडिट कार्ड के लिए दस्तावेज", 
      "क्रेडिट कार्ड के लिए कौन से कागज", "क्रेडिट कार्ड के लिए जरूरी दस्तावेज", "क्रेडिट कार्ड के लिए क्या चाहिए", 
      "क्रेडिट कार्ड के दस्तावेज", "क्रेडिट कार्ड के लिए कागजात", "credit card ke liye documents", 
      "credit card ke liye kya documents chahiye", "credit card ke liye kaun se papers lagenge", 
      "credit card application ke liye documents", "credit card ke liye kya chahiye", "credit card ke documents batao", 
      "ક્રેડિટ કાર્ડ દસ્તાવેજો", "ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ದಾಖಲೆಗಳು", "క్రెడిట్ కార్డ్ పత్రాలు", "கிரெடிட் கார்டு ஆவணங்கள்", 
      "ക്രെഡിറ്റ് കാർഡ് രേഖകൾ", "کریڈٹ کارڈ کی دستاویزات"
    ] 
  },
  { 
    intent: "JOINT_ACCOUNT", 
    keys: [
      "joint account", "joint savings", "संयुक्त खाता", "जॉइंट अकाउंट", "दो लोगों का खाता", 
      "যৌথ একাউণ্ট", "যৌথ অ্যাকাউন্ট", "સંયુક્ત ખાતું", "ಜಂಟಿ ಖಾತೆ", "ఉమ్మడి ఖాతా", 
      "கூட்டு கணக்கு", "ജോയിന്റ് അക്കൗണ്ട്", "جوائنٹ اکاؤنٹ"
    ] 
  },
  { 
    intent: "ADDRESS_UPDATE", 
    keys: [
      "change address", "update address", "address change", "पता बदलना", "पता अपडेट", "address update", 
      "ঠিকানা সলনি", "ঠিকানা পরিবর্তন", "પત્તામાં ફેરફાર", "ವಿಳಾಸ ಬದಲಾವಣೆ", "చిరునామా మార్పు", 
      "முகவரி மாற்றம்", "മേൽവിലാസം മാറ്റുക", "پتہ تبدیل کریں"
    ] 
  },
  { 
    intent: "MOBILE_UPDATE", 
    keys: [
      "change mobile number", "update mobile number", "mobile number change", "मोबाइल नंबर बदलना", 
      "मोबाइल नंबर अपडेट", "mobile number update", "মোবাইল নম্বৰ সলনি", "মোবাইল নম্বর পরিবর্তন", 
      "મોબાઈલ નંબર બદલવો", "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬದಲಾವಣೆ", "మొబైల్ నంబర్ మార్పు", "மொபைல் எண் மாற்றம்", 
      "മൊബൈൽ നമ്പർ മാറ്റുക", "موبائل نمبر تبدیل کریں"
    ] 
  },
  { 
    intent: "EMAIL_UPDATE", 
    keys: [
      "change email", "update email", "email id change", "ईमेल बदलना", "ईमेल अपडेट", "ইমেইল সলনি", 
      "ইমেল পরিবর্তন", "ઈમેલ અપડેટ", "ಇಮೇಲ್ ಬದಲಾವಣೆ", "ఈమెయిల్ నవీకరణ", "மின்னஞ்சல் மாற்றம்", 
      "ഇമെയിൽ മാറ്റുക", "ای میل اپ ڈیٹ"
    ] 
  },
  { 
    intent: "PAN_UPDATE", 
    keys: [
      "pan update", "update pan", "pan link", "पैन अपडेट", "पैन लिंक", "પાન અપડેટ", "ಪ್ಯಾನ್ ಲಿಂಕ್", 
      "పాన్ అనుసంధానం", "பான் இணைப்பு", "പാൻ ലിങ്ക്", "پین اپ ڈیٹ"
    ] 
  },
  { 
    intent: "AADHAAR_LINK", 
    keys: [
      "aadhaar link", "link aadhaar", "aadhaar se link", "आधार लिंक", "आधार से लिंक", "आधार जोड़ना", 
      "আধাৰ লিংক", "আধাৰ কাৰ্ড লিংক", "આધાર લિંક", "ಆಧಾರ್ ಲಿಂಕ್", "ఆధార్ అనుసంధానం", 
      "ஆதார் இணைப்பு", "ആധാർ ലിങ്ക്", "آدھار لنک"
    ] 
  },
  { 
    intent: "PASSBOOK", 
    keys: [
      "passbook", "pass book", "पासबुक", "पास बुक", "পাছবুক", "પાસબુક", "ಪಾಸ್‌ಬುಕ್", 
      "పాస్‌బుక్", "பாஸ்புக்", "പാസ്ബുക്ക്", "پاس بک"
    ] 
  },
  { 
    intent: "FULL_STATEMENT", 
    keys: [
      "account statement", "full statement", "download statement", "statement download", 
      "खाते का स्टेटमेंट", "पूरा स्टेटमेंट", "स्टेटमेंट डाउनलोड", "সম্পূৰ্ণ ষ্টেটমেণ্ট", 
      "সম্পূর্ণ স্টেটমেন্ট", "સંપૂર્ણ સ્ટેટમેન્ટ", "ಸಂಪೂರ್ಣ ಸ್ಟೇಟ್‌ಮೆಂಟ್", "పూర్తి స్టేట్‌మెంట్", 
      "முழு ஸ்டேட்மென்ட்", "പൂർണ്ണ സ്റ്റേറ്റ്മെന്റ്", "مکمل اسٹیٹمنٹ"
    ] 
  },
  { 
    intent: "CHEQUE_STOP", 
    keys: [
      "stop cheque", "stop payment cheque", "cheque stop payment", "चेक रोकना", "चेक पेमेंट रोकना", 
      "stop cheque payment", "চেক বন্ধ কৰা", "চেক পেমেন্ট বন্ধ", "ચેક રોકવો", "ಚೆಕ್ തಡೆಹಿಡಿಯುವುದು", 
      "చెక్కు చెల్లింపు నిలిపివేత", "செக் நிறுத்தம்", "ചെക്ക് തടയുക", "چیک روکنا"
    ] 
  },
  { 
    intent: "KYC_DOCUMENTS", 
    keys: [
      "kyc documents", "documents for kyc", "kyc required documents", "documents needed for kyc", 
      "kyc proof", "kyc identity proof", "kyc address proof", "kyc verification documents", 
      "what documents are needed for kyc", "केवाईसी दस्तावेज", "केवाईसी के लिए दस्तावेज", "केवाईसी के लिए कौन से कागज", 
      "केवाईसी के जरूरी दस्तावेज", "केवाईसी के लिए क्या चाहिए", "पहचान प्रमाण", "पता प्रमाण", 
      "केवाईसी सत्यापन के दस्तावेज", "kyc ke documents", "kyc ke liye kya chahiye", "kyc ke liye kaun se documents", 
      "kyc ke papers", "kyc ke liye kya documents lagenge", "kyc verification ke documents", "kyc mein kaun se documents chahiye", 
      "કેવાયસી દસ્તાવેજો", "ಕೆವೈಸಿ ದಾಖಲೆಗಳು", "కేవైసీ పత్రాలు", "கேஒய்சி ஆவணங்கள்", "കെവൈസി രേഖകൾ", 
      "کے وائی سی دستاویزات"
    ] 
  },
  { 
    intent: "CHEQUE_BOUNCE", 
    keys: [
      "cheque bounce", "check bounce", "cheque dishonour", "चेक बाउंस", "चेक डिसऑनर", "চেক বাউঞ্চ", 
      "ચેક બાઉન્સ", "ಚೆಕ್ ಬೌನ್ಸ್", "చెక్కు బౌన్స్", "செக் பாவுன்ஸ்", "ചെക്ക് ബൗൺസ്", "چیک باؤنس"
    ] 
  },
  { 
    intent: "NEFT", 
    keys: ["neft", "neft transfer", "नेफ्ट", "neft transfer kaise", "નેફ્ટ", "ನೆಫ್ಟ್", "నెఫ్ట్", "நெஃப்ட்", "നെഫ്റ്റ്", "نیفٹ"] 
  },
  { 
    intent: "RTGS", 
    keys: ["rtgs", "rtgs transfer", "आरटीजीएस", "rtgs transfer kaise", "આરટીજીએસ", "ಆರ್‌ಟಿಜಿಎಸ್", "ఆర్టీజీఎస్", "ஆர்டிஜிஎஸ்", "ആർടിജിഎസ്", "آر ٹی جی ایس"] 
  },
  { 
    intent: "IMPS", 
    keys: ["imps", "imps transfer", "आईएमपीएस", "imps transfer kaise", "આઈએમપીએસ", "ಐಎಮ್‌ಪಿಎಸ್", "ఐఎంపిఎస్", "ஐஎம்பிஎஸ்", "ഐഎംപിഎസ്", "آئی ایم پی ایس"] 
  },
  { 
    intent: "UPI_PIN", 
    keys: [
      "upi pin", "forgot upi pin", "change upi pin", "upi pin reset", "यूपीआई पिन", "upi pin भूल गया", 
      "upi pin बदलना", "યુપીઆઈ પિન", "ಯುಪಿಐ ಪಿನ್", "యూపీఐ పిన్", "யுபிஐ பின்", "യുപിഐ പിൻ", "یو پی آئی پن"
    ] 
  },
  { 
    intent: "UPI_COLLECT", 
    keys: [
      "upi collect request", "collect request", "upi request", "collect payment", "upi collect", 
      "यूपीआई कलेक्ट", "payment request", "યુપીઆઈ કલેક્ટ", "యూపీఐ కలెక్ట్", "யுபிஐ கலெக்ட்", "യുപിഐ കളക്ട്"
    ] 
  },
  { 
    intent: "UPI_AUTOPAY", 
    keys: [
      "upi autopay", "autopay", "mandate", "upi mandate", "यूपीआई ऑटोपे", "ऑटोपे", "mandate cancel", 
      "ઓટોપે", "ಆಟೋ ಪೇ", "ఆటోపే", "ஆட்டோபே", "ഓട്ടോപേ", "آٹو پے"
    ] 
  },
  { 
    intent: "BILL_PAYMENT", 
    keys: [
      "bill payment", "pay bill", "electricity bill", "water bill", "recharge", "बिल भुगतान", "बिजली बिल", 
      "पानी का बिल", "रिचार्ज", "বিল পৰিশোধ", "বিল পরিশোধ", "બિલ ચુકવણી", "ಬಿಲ್ ಪಾವತಿ", "బిల్లు చెల్లింపు", 
      "பில் செலுத்துதல்", "ബിൽ അടയ്ക്കൽ", "بل کی ادائیگی"
    ] 
  },
  { 
    intent: "CASH_DEPOSIT_MACHINE", 
    keys: [
      "cash deposit machine", "cdm", "cash deposit atm", "cash deposit machine near", "कैश डिपॉजिट मशीन", 
      "सीडीएम", "સીડીએમ", "సిడిఎం", "சிடிஎம்", "സിഡിഎം"
    ] 
  },
  { 
    intent: "CARD_DELIVERY", 
    keys: [
      "card delivery", "debit card delivery", "card not received", "card नहीं मिला", "कार्ड कब आएगा", 
      "debit card delivery", "કાર્ડ ડિલિવરી", "ಕಾರ್ಡ್ ಡೆಲಿವರಿ", "కార్డ్ డెలివరీ", "கார்டு டெலிவரி", 
      "കാർഡ് ഡെലിവറി", "کارڈ کی ڈیلیوری"
    ] 
  },
  { 
    intent: "CARD_EXPIRY", 
    keys: [
      "card expiry", "expired card", "card expire", "कार्ड एक्सपायर", "कार्ड की expiry", 
      "કાર્ડ સમાપ્તિ", "ಕಾರ್ಡ್ ಮುಕ್ತಾಯ", "కార్డ్ గడువు", "கார்டு காலாவதி", "കാർഡ് കാലാവധി", "کارڈ کی میعاد"
    ] 
  },
  { 
    intent: "CARD_ACTIVATION", 
    keys: [
      "activate card", "card activation", "debit card activate", "कार्ड एक्टिवेट", "डेबिट कार्ड एक्टिवेट", 
      "કાર્ડ સક્રિયકરણ", "ಕಾರ್ಡ್ ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ", "కార్డ్ సక్రియం", "கார்டு ஆக்டிவேஷன்", "കാർഡ് ആക്റ്റിവേഷൻ", 
      "کارڈ ایکٹیویشن"
    ] 
  },
  { 
    intent: "CARD_UNBLOCK", 
    keys: [
      "unblock card", "unblock debit card", "card unblock", "कार्ड अनब्लॉक", "डेबिट कार्ड अनब्लॉक", 
      "કાર્ડ અનબ્લોક", "ಕಾರ್ಡ್ ಅನ್‌ಬ್ಲಾಕ್", "కార్డ్ అన్‌బ్లాక్", "கார்டு அன்பிளாக்", "കാർഡ് അൺബ്ലോക്ക്", 
      "کارڈ ان بلاک"
    ] 
  },
  { 
    intent: "CONTACTLESS", 
    keys: [
      "contactless card", "tap to pay", "contactless payment", "टैप टू पे", "कॉन्टैक्टलेस कार्ड", 
      "ટેપ ટુ પે", "ట్యాప్ టు పే", "டேப் டு பே", "ടാപ്പ് ടു പേ"
    ] 
  },
  { 
    intent: "INTERNATIONAL_CARD", 
    keys: [
      "international transaction", "international card", "international usage", "विदेश में कार्ड", 
      "international payment", "આંતરરાષ્ટ્રીય ઉપયોગ", "అంతర్జాతీయ లావాదేవీ", "சர்வதேச பயன்பாடு", 
      "അന്താരാഷ്ട്ര ഉപയോഗം"
    ] 
  },
  { 
    intent: "ACCOUNT_CLOSURE", 
    keys: [
      "close account", "account closure", "close savings account", "खाता बंद करना", "अकाउंट बंद करना", 
      "একাউণ্ট বন্ধ কৰা", "অ্যাকাউন্ট বন্ধ করা", "ખાતું બંધ કરવું", "ಖಾತೆ ಮುಚ್ಚುವುದು", "ఖాతా మూసివేత", 
      "கணக்கு மூடுதல்", "അക്കൗണ്ട് ക്ലോസ് ചെയ്യൽ", "اکاؤنٹ بند کرنا"
    ] 
  },
  { 
    intent: "BRANCH_TRANSFER", 
    keys: [
      "transfer branch", "change home branch", "branch change", "home branch change", "होम ब्रांच बदलना", 
      "शाखा बदलना", "શાખા બદલવી", "ಶಾಖೆ ಬದಲಾವಣೆ", "శాఖ మార్పు", "கிளை மாற்றம்", "ബ്രാഞ്ച് മാറ്റുക", 
      "برانچ کی تبدیلی"
    ] 
  },
  { 
    intent: "DORMANT", 
    keys: [
      "dormant account", "inactive account", "inoperative account", "डॉर्मेंट अकाउंट", "निष्क्रिय खाता", 
      "inoperative account", "નિષ્ક્રિય ખાતું", "ನಿಷ್ಕ್ರಿಯ ಖಾತೆ", "నిష్క్రియ ఖాతా", "செயலற்ற கணக்கு", 
      "നിഷ്ക്രിയ അക്കൗണ്ട്", "غیر فعال اکاؤنٹ"
    ] 
  },
  { 
    intent: "DEBIT_CARD_APPLICATION", 
    keys: [
      "debit card application", "apply for debit card", "debit card apply", "get a debit card", 
      "new debit card", "debit card request", "debit card application process", "how to get debit card", 
      "debit card procedure", "request debit card", "डेबिट कार्ड के लिए आवेदन", "डेबिट कार्ड कैसे लें", 
      "डेबिट कार्ड के लिए आवेदन कैसे करें", "डेबिट कार्ड चाहिए", "नया डेबिट कार्ड", "डेबिट कार्ड के लिए अनुरोध", 
      "डेबिट कार्ड आवेदन प्रक्रिया", "debit card ke liye apply kaise kare", "debit card kaise milega", 
      "debit card chahiye", "debit card lene ka process", "debit card ke liye apply karna hai", 
      "new debit card chahiye", "debit card request karni hai", "ડેબિટ કાર્ડ માટે અરજી", 
      "ಡೆಬಿಟ್ ಕಾರ್ಡ್‌ಗೆ ಅರ್ಜಿ", "డెబిట్ కార్డ్ కోసం దరఖాస్తు", "டெபிட் கார்டு விண்ணப்பம்", 
      "ഡെബിറ്റ് കാർഡിനായുള്ള അപേക്ഷ", "ڈیبٹ کارڈ کی درخواست"
    ] 
  },
  { 
    intent: "LOAN_DOCUMENTS", 
    keys: [
      "loan documents", "documents for loan", "loan required documents", "documents needed for loan", 
      "loan application documents", "documents required to apply for loan", "loan proof", 
      "loan verification documents", "what documents are needed for loan", "लोन के लिए दस्तावेज", 
      "ऋण के लिए आवेदन", "लोन के जरूरी दस्तावेज", "लोन के लिए कौन से कागज", "लोन के लिए क्या चाहिए", 
      "लोन आवेदन के दस्तावेज", "लोन के लिए कागजात", "loan ke documents", "loan ke liye kya chahiye", 
      "loan ke liye kaun se documents", "loan ke papers", "loan apply karne ke liye documents", 
      "loan ke liye kya documents lagenge", "loan application ke papers", "લોન દસ્તાવેજો", 
      "ಸಾಲದ ದಾಖಲೆಗಳು", "రుణ పత్రాలు", "கடன் ஆவணங்கள்", "വായ്പ രേഖകൾ", "قرض کی دستاویزات"
    ] 
  },
  { 
    intent: "TDS", 
    keys: ["tds", "tds certificate", "tax deducted", "टीडीएस", "टीडीएस सर्टिफिकेट", "ટીડીએસ", "ಟಿಡಿಎಸ್", "టిడిఎస్", "டிடிஎஸ்", "ടിഡിഎസ്", "ٹی ڈی ایس"] 
  },
  { 
    intent: "INTEREST_CERTIFICATE", 
    keys: [
      "interest certificate", "interest certificate download", "ब्याज प्रमाण पत्र", "interest certificate चाहिए", 
      "વ્યાજ પ્રમાણપત્ર", "ಬಡ್ಡಿ ಪ್ರಮಾಣಪತ್ರ", "వడ్డీ పత్రం", "வட்டி சான்றிதழ்", "പലിശ സർട്ടിഫിക്കറ്റ്"
    ] 
  },
  { 
    intent: "ATM_CARD_LIMIT", 
    keys: [
      "daily atm limit", "daily cash limit", "atm daily limit", "एक दिन में atm से कितना", "atm daily limit कितना", 
      "દૈનિક એટીએમ મર્યાદા", "ದೈನಂದಿನ ಎಟಿಎಂ ಮಿತಿ", "రోజువారీ ఏటీఎం పరిమితి", "தினசரி ஏடிஎம் வரம்பு", 
      "പ്രതിദിന എടിഎം ലിമിറ്റ്"
    ] 
  },
  { 
    intent: "BANK_TRANSFER_SAFETY", 
    keys: [
      "safe transfer", "transfer safe", "how to safely transfer", "transfer safety", "सुरक्षित ट्रांसफर", 
      "पैसे भेजते समय सावधानी", "સુરક્ષિત ટ્રાન્સફર", "ಸುರಕ್ಷಿತ ವರ್ಗಾವಣೆ", "సురక్షిత బదిలీ", 
      "பாதுகாப்பான பரிமாற்றம்", "സുരക്ഷിത ട്രാൻസ്ഫർ"
    ] 
  },
  { 
    intent: "PHISHING", 
    keys: [
      "phishing", "fake link", "fake sms", "fake call", "otp scam", "फर्जी लिंक", "फर्जी sms", 
      "फर्जी कॉल", "ओटीपी फ्रॉड", "નકલી લિંક", "ಫೇಕ್ ಕಾಲ್", "నకిలీ కాల్", "போலி அழைப்பு", "വ്യാജ കോൾ"
    ] 
  },
  { 
    intent: "ATM_RETENTION", 
    keys: [
      "atm card retained", "atm kept my card", "atm swallowed card", "atm card stuck", 
      "एटीएम ने कार्ड रख लिया", "एटीएम में कार्ड फंस गया", "એટીએમમાં કાર્ડ અટવાઈ ગયું", 
      "ಎಟಿಎಂನಲ್ಲಿ ಕಾರ್ಡ್ ಸಿಲುಕಿಕೊಂಡಿದೆ", "ఏటీఎం లో కార్డ్ ఇరుక్కుపోయింది", "ஏடிஎമ്മில் கார்டு சிக்கிக்கொண்டது", 
      "എടിഎമ്മിൽ കാർഡ് കുടുങ്ങി"
    ] 
  },
  { 
    intent: "ATM_RECEIPT", 
    keys: ["atm receipt", "cash withdrawal receipt", "एटीएम रसीद", "atm receipt नहीं", "એટીએમ રસીદ", "ಎಟಿಎಂ ರಸೀದಿ", "ఏటీఎం రసీదు", "ஏடிஎம் ரசீது", "എടിഎം രസീത്"] 
  },
  { 
    intent: "SERVICE_REQUEST", 
    keys: [
      "service request", "bank service request", "request status", "सर्विस रिक्वेस्ट", "service request status", 
      "સેવા વિનંતી", "ಸೇವೆ ವಿನಂತಿ", "సేవ అభ్యర్థన", "சேவை கோரிக்கை", "സേവന അഭ്യർത്ഥന"
    ] 
  },
  { 
    intent: "CREDIT_CARD_APPLICATION", 
    keys: [
      "credit card application", "apply for credit card", "credit card apply", "credit card application process", 
      "how to get credit card", "how to apply for credit card", "credit card procedure", "credit card registration", 
      "credit card request", "credit card eligibility", "क्रेडिट कार्ड के लिए आवेदन", "क्रेडिट कार्ड कैसे लें", 
      "क्रेडिट कार्ड के लिए आवेदन कैसे करें", "क्रेडिट कार्ड की प्रक्रिया", "क्रेडिट कार्ड के लिए अप्लाई", 
      "क्रेडिट कार्ड कैसे मिलेगा", "क्रेडिट कार्ड आवेदन प्रक्रिया", "credit card ke liye apply kaise kare", 
      "credit card kaise milega", "credit card ke liye kya karna hai", "credit card application kaise kare", 
      "credit card apply karna hai", "credit card lene ka process", "credit card kaise le sakte hain", 
      "ક્રેડિટ કાર્ડ અરજી", "ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಅಪ್ಲಿಕೇಶನ್", "క్రెడిట్ కార్డ్ దరఖాస్తు", "கிரெடிட் கார்டு விண்ணப்பம்", 
      "ക്രെഡിറ്റ് കാർഡ് അപേക്ഷ", "کریڈٹ کارڈ کی درخواست"
    ] 
  },
  { 
    intent: "HELP", 
    keys: [
      "help", "what can you do", "what can i ask", "options", "menu", "मदद", "क्या पूछ सकता", 
      "आप क्या कर सकते", "help me", "সাহায্য", "সহায়তা", "मदत", "મદદ", "ಸಹಾಯ", "సహాయం", "உதவி", 
      "സഹായം", "مدد"
    ] 
  }
];

const replies = {
  hi: {
    CHECK_BALANCE:`आपके डेमो सेविंग्स खाते में उपलब्ध बैलेंस पच्चीस हजार चार सौ रुपये है। यह केवल प्रोटोटाइप का mock data है।`,
        CREDIT_CARD_APPLICATION: `क्रेडिट कार्ड आवेदन के लिए आप योनो (YONO) ऐप या नेट बैंकिंग के माध्यम से ऑनलाइन अप्लाई कर सकते हैं। इसके अलावा आप आवश्यक आय प्रमाण (Income Proof) के साथ नजदीकी शाखा में भी जा सकते हैं।`,
    LOAN_DOCUMENTS: `लोन आवेदन के लिए आपको पहचान प्रमाण (आधार, पैन), निवास प्रमाण, पिछले 6 महीनों का बैंक स्टेटमेंट और आय प्रमाण (जैसे सैलरी स्लिप, फॉर्म 16 या आईटीआर) की आवश्यकता होगी। आवश्यक दस्तावेजों की सटीक सूची आपके लोन प्रकार पर निर्भर करती है।`,

    ACCOUNT_NUMBER:`आपके डेमो खाते के आखिरी चार अंक 1234 हैं। सुरक्षा के लिए पूरा account number voice पर नहीं बताया जाता।`,
    MINI_STATEMENT:`हाल के तीन लेन-देन: 14 अगस्त को पांच हजार रुपये cash deposit, 12 अगस्त को पांच सौ रुपये UPI payment, और 10 अगस्त को दो हजार रुपये ATM withdrawal।`,
    BANK_TIMINGS:`डेमो के लिए शाखा समय सुबह 10 बजे से शाम 4 बजे तक रखा गया है। छुट्टी के दिन समय अलग हो सकता है।`,
        NEARBY_BRANCH: `इस प्रोटोटाइप डेमो में आपकी नजदीकी शाखा सिविल लाइंस, प्रयागराज दिखाई गई है। वास्तविक दूरी और लाइव लोकेशन ट्रैकिंग के लिए इस मॉडल में मैप एपीआई और लोकेशन परमिशन जोड़नी होगी।`,

        DEBIT_CARD_APPLICATION: `नए डेबिट कार्ड के लिए आप योनो (YONO) ऐप या नेट बैंकिंग में 'Card Services' में जाकर ऑनलाइन आवेदन कर सकते हैं। आप अपनी गृह शाखा (Home Branch) में जाकर भी इसके लिए फॉर्म जमा कर सकते हैं।`,

    ATM:`डेमो में SBI ATM Civil Lines, Prayagraj दिखाया गया है। वास्तविक ATM खोजने के लिए location permission जरूरी होगी।`,
        CREDIT_CARD_DOCUMENTS: `क्रेडिट कार्ड के लिए आपको पहचान प्रमाण (जैसे पैन कार्ड, आधार कार्ड), वर्तमान पता प्रमाण और आय का प्रमाण (जैसे पिछले 3 महीने की सैलरी स्लिप, बैंक स्टेटमेंट या लेटेस्ट ITR) की आवश्यकता होगी।`,
        KYC_DOCUMENTS: `केवाईसी (KYC) वेरिफिकेशन के लिए आपको एक वैध पहचान प्रमाण (जैसे आधार कार्ड, पैन कार्ड, वोटर आईडी या पासपोर्ट) और एक वर्तमान पता प्रमाण की आवश्यकता होगी। कृपया इन मूल दस्तावेजों और उनकी फोटोकॉपी के साथ अपनी नजदीकी शाखा में संपर्क करें।`,

    IFSC:`यह प्रोटोटाइप demo IFSC SBIN0000000 इस्तेमाल करता है। असली transfer के लिए अपनी शाखा का official IFSC ही इस्तेमाल करें।`,
    ACCOUNT_TYPE:`यह डेमो Savings Account के लिए बनाया गया है।`,
    MAX_BALANCE:`हर SBI account के लिए एक universal maximum balance नहीं होता। यह account type और उसके नियमों पर निर्भर करता है। इसलिए केवल voice assistant के बताए किसी एक fixed amount पर भरोसा न करें।`,
    MINIMUM_BALANCE:`Minimum balance account type पर निर्भर करता है। कई savings products में अलग नियम हो सकते हैं; अपने account variant की official terms देखें।`,
    UPI_FAILED:`अगर UPI payment failed है, पहले transaction status और account debit check करें। पैसा कट गया हो तो transaction ID सुरक्षित रखें और bank/UPI app में complaint दर्ज करें।`,
    UPI_PENDING:`UPI payment pending होने पर तुरंत दोबारा payment न करें। पहले transaction status देखें और कुछ समय बाद beneficiary/account status verify करें।`,
    UPI_NOT_RECEIVED:`अगर आपके खाते से पैसा कट गया लेकिन सामने वाले को नहीं मिला, transaction ID रखें और UPI app में dispute/complaint विकल्प इस्तेमाल करें।`,
        DEBIT_CARD_DOCUMENTS: `डेबिट कार्ड (एटीएम कार्ड) के लिए आमतौर पर किसी अलग दस्तावेज की आवश्यकता नहीं होती है यदि आपका खाता पहले से ही केवाईसी अपडेटेड है। यदि नया खाता है, तो पहचान प्रमाण (आधार, पैन) और पता प्रमाण ही पर्याप्त हैं।`,

    ATM_CASH_NOT_RECEIVED:`ATM ने cash नहीं दिया लेकिन account debit हो गया है तो transaction receipt/ID रखें और bank/ATM dispute दर्ज करें।`,
    CARD_BLOCK:`अगर debit card खो गया है या चोरी हो गया है, सुरक्षा के लिए उसे तुरंत block/hotlist करें और official bank channel से replacement मांगें।`,
    PIN:`PIN भूलने पर official ATM/mobile/internet banking process से PIN reset करें। PIN किसी व्यक्ति या assistant को न बताएं।`,
        KYC: `केवाईसी प्रक्रिया या अपडेट के लिए आप अपने वैध पहचान पत्र और निवास प्रमाण पत्र के साथ नजदीकी एसबीआई शाखा में जा सकते हैं। सुरक्षा के लिए कभी भी अपना ओटीपी या पिन किसी के साथ साझा न करें।`,

    NOMINEE:`Nominee add या change करने के लिए bank के official process/branch का उपयोग करें।`,
    CHEQUE:`Cheque book के लिए official banking channel से request कर सकते हैं। Cheque पर OTP, PIN या sensitive login details न लिखें।`,
    CASH_DEPOSIT:`Cash deposit के लिए branch cash counter या supported cash-deposit machine का उपयोग करें और receipt जरूर रखें।`,
    CASH_WITHDRAWAL:`Cash withdrawal ATM या branch से किया जा सकता है। PIN किसी को न बताएं और transaction receipt संभालकर रखें।`,
    CARD_LIMIT:`Debit card और ATM limits account/card variant पर निर्भर करती हैं। अपने card की official limit check करें; prototype कोई universal limit नहीं मानता।`,
    TRANSFER_LIMIT:`UPI/fund-transfer limit bank, account और payment method के अनुसार बदल सकती है। Transfer से पहले app में current limit देखें।`,
    CHARGES:`Bank charges service और account type पर निर्भर करते हैं। किसी भी charge की current official schedule को verify करें।`,
    INTEREST:`Savings/FD interest rate product और समय के साथ बदल सकती है। Current rate के लिए official bank rate page या branch verify करें।`,
    FD:`Fixed Deposit में एक तय अवधि के लिए पैसा जमा किया जाता है और interest मिलता है। Rate और premature-withdrawal rules product के अनुसार बदलते हैं।`,
        LOAN: `आप होम लोन, पर्सनल लोन, कार लोन या एजुकेशन लोन के लिए हमारे योनो (YONO) ऐप या नेट बैंकिंग के माध्यम से ऑनलाइन आवेदन कर सकते हैं। अधिक जानकारी और पात्रता (Eligibility) जांचने के लिए आप अपनी नजदीकी शाखा में भी संपर्क कर सकते हैं।`,

    LOAN_EMI:`EMI amount और due date आपके loan account पर निर्भर हैं। Demo assistant exact EMI नहीं बनाता; official loan statement/app से verify करें।`,
    MOBILE_BANKING:`Mobile/net banking के लिए official bank app या website का ही उपयोग करें। Unknown links पर login details न डालें।`,
    PASSWORD:`Password भूलने पर official reset flow इस्तेमाल करें। Password, OTP, PIN या CVV किसी के साथ share न करें।`,
    FRAUD:`अगर unauthorized transaction दिखे तो तुरंत card/account channel सुरक्षित करें, official bank support को report करें और transaction details सुरक्षित रखें। OTP/PIN किसी को न बताएं।`,
    COMPLAINT:`Complaint के लिए official bank grievance/customer-care channel या branch का उपयोग करें। Complaint/reference number संभालकर रखें।`,
    ACCOUNT_STATUS:`डेमो account status Active है। असली account status के लिए official banking channel से verify करें।`,
    BANK_DETAILS:`यह prototype State Bank of India के voice-banking use cases का demo है। इसमें account, payments, card, KYC, branch और safety questions शामिल किए गए हैं।`,
    SATURDAY_BANK:`SBI की सामान्य branch schedule के अनुसार दूसरा और चौथा शनिवार बैंक अवकाश रहता है। पहला, तीसरा और पांचवां शनिवार सामान्यतः working day होते हैं। फिर भी local/state holiday या किसी specific branch का schedule अलग हो सकता है, इसलिए जाने से पहले official branch details verify करें।`,
    SUNDAY_BANK:`रविवार को सामान्य बैंक शाखाएं बंद रहती हैं। ATM और digital banking services उपलब्ध रह सकती हैं।`,
    TODAY_BANK:`आज की branch opening local holiday और branch schedule पर निर्भर करती है। इस demo में मंगलवार को branch working day माना गया है। किसी खास तारीख की छुट्टी के लिए official branch/holiday calendar verify करें।`,
        HOLIDAY_BANK: `एसबीआई बैंक शाखाएं प्रत्येक रविवार और महीने के दूसरे व चौथे शनिवार को बंद रहती हैं। सार्वजनिक, राष्ट्रीय और क्षेत्रीय त्योहारों की छुट्टियों की पूरी सूची जानने के लिए कृपया एसबीआई की आधिकारिक वेबसाइट पर 'हॉलिडे कैलेंडर' देखें, क्योंकि ये तारीखें हर राज्य के अनुसार अलग हो सकती हैं।`,

    BRANCH_LUNCH:`हर branch में अलग lunch arrangement हो सकता है। आम तौर पर banking counters पूरी तरह बंद करके एक universal lunch break नहीं मानना चाहिए; अपनी branch का schedule verify करें।`,
        ACCOUNT_OPENING: `नया खाता खोलने के लिए आपको पहचान प्रमाण (जैसे आधार, पैन या वोटर आईडी) और वर्तमान पता प्रमाण की आवश्यकता होगी। आप अपनी नजदीकी शाखा में मूल दस्तावेज और उनकी जेरॉक्स कॉपी के साथ संपर्क कर सकते हैं।`,

    JOINT_ACCOUNT:`Joint account दो या अधिक लोगों के नाम पर खोला जा सकता है। Operation mode जैसे Either or Survivor account opening के समय चुना जाता है।`,
    ADDRESS_UPDATE:`Address update के लिए official bank channel या branch में valid address proof के साथ request करें।`,
    MOBILE_UPDATE:`Registered mobile number बदलने के लिए official bank process/branch का उपयोग करें। OTP या PIN किसी को न बताएं।`,
    EMAIL_UPDATE:`Registered email update करने के लिए official banking channel या branch का उपयोग करें।`,
    PAN_UPDATE:`PAN details update/link करने के लिए official bank channel का उपयोग करें और PAN details केवल trusted banking channel में दें।`,
    AADHAAR_LINK:`Aadhaar linking/update के लिए official bank channel का उपयोग करें। Aadhaar number या OTP voice assistant को न बताएं।`,
    PASSBOOK:`Passbook update/print के लिए branch या available passbook kiosk का उपयोग किया जा सकता है।`,
    FULL_STATEMENT:`Account statement official mobile/internet banking या branch से प्राप्त किया जा सकता है।`,
    CHEQUE_STOP:`Cheque payment रोकने के लिए cheque number और account details के साथ official stop-payment service का उपयोग करें।`,
    CHEQUE_BOUNCE:`Cheque bounce होने पर bank charges और applicable process हो सकता है। Return memo संभालकर रखें और जरूरत होने पर branch से reason पूछें।`,
    NEFT:`NEFT एक bank-to-bank electronic transfer service है। Transfer करते समय beneficiary account number और IFSC ध्यान से verify करें।`,
    RTGS:`RTGS बड़े-value bank transfers के लिए इस्तेमाल होने वाली electronic transfer service है। Beneficiary details verify करके ही transfer करें।`,
    IMPS:`IMPS instant electronic fund transfer service है। Transfer से पहले beneficiary details और amount दोबारा check करें।`,
    UPI_PIN:`UPI PIN केवल UPI app में खुद enter करें। इसे assistant, caller या किसी व्यक्ति को कभी न बताएं। भूलने पर official UPI reset flow इस्तेमाल करें।`,
    UPI_COLLECT:`UPI collect request स्वीकार करने से पहले payer/merchant का नाम और amount verify करें। Unknown request को approve न करें।`,
    UPI_AUTOPAY:`UPI AutoPay mandate recurring payments के लिए होता है। Mandate create या cancel करने से पहले merchant और amount verify करें।`,
    BILL_PAYMENT:`Electricity, water, mobile recharge और अन्य bills official banking/UPI app से pay किए जा सकते हैं। Unknown payment links से बचें।`,
    CASH_DEPOSIT_MACHINE:`Cash Deposit Machine में cash जमा करते समय amount और account details verify करें और receipt जरूर लें।`,
    CARD_DELIVERY:`Debit card delivery status के लिए official bank channel में registered request/status check करें।`,
    CARD_EXPIRY:`Card expire होने वाला हो तो official bank process से replacement/renewal की जानकारी लें।`,
    CARD_ACTIVATION:`New debit card activation के लिए official ATM/mobile banking process का उपयोग करें। PIN किसी को न बताएं।`,
    CARD_UNBLOCK:`अगर card temporarily blocked है तो official bank channel से unblock process शुरू करें। अगर card lost/stolen है तो उसे unblock न करें; पहले security verify करें।`,
    CONTACTLESS:`Contactless card में tap-to-pay सुविधा होती है। Unknown terminal या suspicious transaction पर card use न करें।`,
    INTERNATIONAL_CARD:`International card usage आपके card settings और eligibility पर निर्भर करता है। Foreign transaction शुरू करने से पहले official channel में settings और charges verify करें।`,
    ACCOUNT_CLOSURE:`Account close करने से पहले balance, pending payments, linked mandates और automatic debits check करें। Closure official branch/process से करें।`,
    BRANCH_TRANSFER:`Home branch बदलने के लिए official branch/mobile banking process उपलब्ध होने पर उसका उपयोग करें।`,
    DORMANT:`लंबे समय तक customer-initiated transactions न होने पर account inactive/dormant हो सकता है। Reactivation के लिए official bank process और KYC verification की जरूरत हो सकती है।`,
    TDS:`TDS details और certificate official internet banking/branch से check करें। Tax advice के लिए qualified tax professional से verify करें।`,
    INTEREST_CERTIFICATE:`Interest certificate official banking channel से उपलब्ध हो सकता है। Exact availability account/product पर निर्भर है।`,
    ATM_CARD_LIMIT:`ATM daily cash withdrawal limit card variant और account rules पर निर्भर करती है। अपने official card/app में current limit check करें।`,
    BANK_TRANSFER_SAFETY:`Transfer करने से पहले beneficiary name, account number, IFSC और amount verify करें। OTP, PIN और CVV किसी को न बताएं।`,
    PHISHING:`अगर कोई fake call, SMS या link OTP/PIN/password मांगता है तो उसे ignore करें। Official bank website/app खुद खोलें और suspicious transaction हो तो तुरंत report करें।`,
    ATM_RETENTION:`अगर ATM ने आपका card रख लिया है तो card को immediately secure/block करने के लिए official bank channel से contact करें और ATM location/ID note करें।`,
    ATM_RECEIPT:`ATM receipt न मिले तो transaction SMS/app statement से transaction details देखें और जरूरत होने पर official bank complaint करें।`,
    SERVICE_REQUEST:`Service request status जानने के लिए official bank channel में request/reference number से check करें।`,
    HELP:`आप balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, card lost, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud और complaint जैसे सवाल पूछ सकते हैं।`,
    UNKNOWN_INTENT:`मुझे यह सवाल पूरी तरह समझ नहीं आया। आप अपना सवाल सामान्य भाषा में दोबारा पूछें, जैसे “मेरा balance कितना है?”, “UPI payment pending है”, “मेरा card खो गया”, या “नजदीकी ATM कहाँ है?”`
  },
  en: {
    CHECK_BALANCE:`Your demo savings account available balance is ₹12,500. This is mock data for the prototype.`,
        CREDIT_CARD_APPLICATION: `To apply for a credit card, you can submit an online application through the YONO app or internet banking. Alternatively, you can visit your nearest branch with your income and identity proofs.`,
    DEBIT_CARD_APPLICATION: `To apply for a new debit card, you can log into the YONO app or internet banking and navigate to 'Card Services' to submit a request. You can also apply offline by visiting your home branch.`,

    ACCOUNT_NUMBER:`The last four digits of your demo account are 1234. For security, the full account number is not spoken.`,
    MINI_STATEMENT:`Recent transactions: 14 Aug ₹5,000 cash deposit, 12 Aug ₹500 UPI payment, and 10 Aug ₹2,000 ATM withdrawal.`,
    BANK_TIMINGS:`For this demo, branch hours are 10 AM to 4 PM. Holiday timings may differ.`,
        NEARBY_BRANCH: `In this prototype demo, your nearest branch is shown as Civil Lines, Prayagraj. For real-time distance and live tracking, a map API and location permission must be added to this model.`,

        DEBIT_CARD_DOCUMENTS: `Generally, no separate documents are required for a debit card if your bank account is already fully KYC-updated. If it is for a new account, your standard identity (Aadhaar, PAN) and address proofs are sufficient.`,
    KYC_DOCUMENTS: `To complete your KYC verification, you will need a valid Identity Proof (such as an Aadhaar Card, PAN Card, Voter ID, or Passport) and a current Address Proof. Please visit your nearest branch with these original documents and their photocopies.`,

    ATM:`The demo shows an SBI ATM in Civil Lines, Prayagraj. A real ATM finder needs location permission.`,
    IFSC:`The prototype uses demo IFSC SBIN0000000. For a real transfer, always use the official IFSC of your branch.`,
    ACCOUNT_TYPE:`This prototype uses a demo Savings Account.`,
        ACCOUNT_OPENING: `To open a new account, you will need valid Identity Proof (like Aadhaar Card, PAN Card, or Passport) and current Address Proof. Please visit your nearest branch with the original documents and their photocopies.`,
    HOLIDAY_BANK: `SBI bank branches remain closed on all Sundays and the second and fourth Saturdays of every month. For a complete list of public, national, and regional gazetted holidays, please check the official 'Holiday Calendar' on the SBI website, as festival dates vary by state.`,

    MAX_BALANCE:`There is no single universal maximum balance for every SBI account. It depends on the account type and its terms. Do not rely on a fixed amount from a voice assistant.`,
    MINIMUM_BALANCE:`Minimum-balance rules depend on the account variant. Check the official terms for your specific savings product.`,
    UPI_FAILED:`If a UPI payment failed, first check the transaction status and whether your account was debited. Keep the transaction ID and raise a complaint through the official UPI/bank channel if needed.`,
    UPI_PENDING:`If a UPI payment is pending, avoid paying again immediately. Check the transaction status and verify the beneficiary after the status is clear.`,
        CREDIT_CARD_DOCUMENTS: `To get a credit card, you will need Identity Proof (PAN Card, Aadhaar Card), current Address Proof, and Income Proof (such as your last 3 months' salary slips, bank statements, or your latest filed ITR).`,
    LOAN_DOCUMENTS: `For loan applications, you will generally need Identity Proof (Aadhaar, PAN), Address Proof, bank statements for the last 6 months, and Income Proof (such as salary slips, Form 16, or ITR). The exact document checklist depends on the specific loan type.`,

    UPI_NOT_RECEIVED:`If your account was debited but the recipient did not receive the money, keep the transaction ID and use the dispute/complaint option in the official UPI app.`,
    ATM_CASH_NOT_RECEIVED:`If an ATM did not dispense cash but your account was debited, keep the transaction ID/receipt and raise an ATM dispute with the bank.`,
    CARD_BLOCK:`If your debit card is lost or stolen, block/hotlist it immediately through an official bank channel and request a replacement.`,
    PIN:`If you forgot your PIN, use the official ATM/mobile/internet-banking reset process. Never share your PIN with anyone.`,
        KYC: `To complete or update your KYC, please visit your nearest SBI branch with your valid identity and address proofs. For security reasons, never share your OTP or PIN with anyone.`,

    NOMINEE:`Use the bank's official process or branch to add or change a nominee.`,
    CHEQUE:`You can request a cheque book through an official banking channel. Never write OTPs, PINs, or login details on a cheque.`,
    CASH_DEPOSIT:`For a cash deposit, use a supported branch counter or cash-deposit machine and keep the receipt.`,
    CASH_WITHDRAWAL:`You can withdraw cash at an ATM or branch. Never share your PIN and keep the transaction receipt.`,
    CARD_LIMIT:`Debit-card and ATM limits depend on the card/account variant. Check your official card limit; the prototype does not assume one universal limit.`,
    TRANSFER_LIMIT:`UPI and fund-transfer limits can vary by bank, account, and payment method. Check the current limit in your official app before transferring.`,
    CHARGES:`Bank charges depend on the service and account type. Verify the current official schedule before relying on a fee amount.`,
    INTEREST:`Savings and FD interest rates depend on the product and can change. Verify the current official rate before making a decision.`,
    FD:`A Fixed Deposit keeps money for a chosen tenure and pays interest. Rates and premature-withdrawal rules vary by product.`,
        LOAN: `You can apply for a Home Loan, Personal Loan, Car Loan, or Education Loan online through the YONO app or internet banking. To check your eligibility and detailed documentation requirements, please visit your nearest branch.`,

    LOAN_EMI:`Your EMI and due date depend on your loan account. This demo does not invent an exact EMI; verify it in the official loan statement/app.`,
    MOBILE_BANKING:`Use only the official bank app or website for mobile/net banking. Do not enter login details on unknown links.`,
    PASSWORD:`Use the official password-reset flow if you forgot your password. Never share your password, OTP, PIN, or CVV.`,
    FRAUD:`For an unauthorized transaction, secure the affected card/account immediately, report it through an official bank channel, and keep the transaction details. Never share OTP or PIN.`,
    COMPLAINT:`Use the official bank grievance/customer-care channel or branch to register a complaint. Keep the complaint/reference number.`,
    ACCOUNT_STATUS:`The demo account status is Active. Verify your real account status through an official banking channel.`,
    BANK_DETAILS:`This prototype demonstrates SBI voice-banking use cases across accounts, payments, cards, KYC, branches and customer safety.`,
    HELP:`You can ask about balance, account number, mini statement, branches/ATMs, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loans, EMI, mobile banking, password, fraud and complaints.`,
    UNKNOWN_INTENT:`I could not fully understand that. Try asking in simple words, such as “what is my balance?”, “my UPI payment is pending”, “my card is lost”, or “where is the nearest ATM?”`
  },
  as: {
  CHECK_BALANCE:`আপোনাৰ ডেমো ছেভিংছ একাউণ্টৰ উপলব্ধ বেলেঞ্চ ₹১২,৫০০। এইটো প্ৰ'ট'টাইপৰ বাবে ব্যৱহাৰ কৰা মক ডাটা।`,
  CREDIT_CARD_APPLICATION: `ক্ৰেডিট কাৰ্ডৰ বাবে আবেদন কৰিবলৈ YONO এপ বা ইণ্টাৰনেট বেংকিঙৰ জৰিয়তে অনলাইন আবেদন কৰিব পাৰে। বিকল্পভাৱে, আপোনাৰ আয় আৰু পৰিচয়ৰ প্ৰমাণপত্ৰ লৈ নিকটতম শাখালৈ যাব পাৰে।`,
  DEBIT_CARD_APPLICATION: `নতুন ডেবিট কাৰ্ডৰ বাবে আবেদন কৰিবলৈ YONO এপ বা ইণ্টাৰনেট বেংকিঙত লগ ইন কৰি 'Card Services' লৈ গৈ অনুৰোধ দাখিল কৰিব পাৰে। আপুনি আপোনাৰ হোম ব্ৰাঞ্চলৈ গৈও অফলাইন আবেদন কৰিব পাৰে।`,

  ACCOUNT_NUMBER:`আপোনাৰ ডেমো একাউণ্ট নম্বৰৰ শেষৰ চাৰিটা সংখ্যা ১২৩৪। সুৰক্ষাৰ বাবে সম্পূৰ্ণ একাউণ্ট নম্বৰ কোৱা নহয়।`,
  MINI_STATEMENT:`শেহতীয়া লেনদেনসমূহ: ১৪ আগষ্টত ₹৫,০০০ নগদ জমা, ১২ আগষ্টত ₹৫০০ UPI পেমেণ্ট আৰু ১০ আগষ্টত ₹২,০০০ ATM উত্তোলন।`,
  BANK_TIMINGS:`এই ডেমোৰ বাবে শাখাৰ সময় পুৱা ১০ বজাৰ পৰা বিয়লি ৪ বজালৈ। বন্ধৰ দিনত সময় বেলেগ হ'ব পাৰে।`,
  NEARBY_BRANCH: `এই প্ৰ'ট'টাইপ ডেমোত আপোনাৰ নিকটতম শাখা চিভিল লাইনছ, প্ৰয়াগৰাজ হিচাপে দেখুওৱা হৈছে। বাস্তৱ সময়ৰ দূৰত্ব আৰু লাইভ ট্ৰেকিঙৰ বাবে মেপ API আৰু লোকেচন অনুমতি যোগ কৰিব লাগিব।`,

  DEBIT_CARD_DOCUMENTS: `সাধাৰণতে, যদি আপোনাৰ বেংক একাউণ্ট সম্পূৰ্ণ KYC আপডেট কৰা থাকে, তেন্তে ডেবিট কাৰ্ডৰ বাবে পৃথক নথিপত্ৰৰ প্ৰয়োজন নহয়। নতুন একাউণ্টৰ বাবে সাধাৰণ পৰিচয় প্ৰমাণ (আধাৰ, PAN) আৰু ঠিকনাৰ প্ৰমাণ যথেষ্ট।`,
  KYC_DOCUMENTS: `KYC সম্পূৰ্ণ কৰিবলৈ আপোনাক বৈধ পৰিচয় প্ৰমাণ (যেনে আধাৰ কাৰ্ড, PAN, ভোটাৰ ID বা পাছপ'ৰ্ট) আৰু বৰ্তমানৰ ঠিকনাৰ প্ৰমাণৰ প্ৰয়োজন হ'ব। অনুগ্ৰহ কৰি এই মূল নথিপত্ৰসমূহ আৰু সেইবোৰৰ ফটোকপি লৈ নিকটতম শাখালৈ যাওক।`,

  ATM:`এই ডেমোত চিভিল লাইনছ, প্ৰয়াগৰাজৰ এটা SBI ATM দেখুওৱা হৈছে। বাস্তৱ ATM বিচাৰি উলিয়াবলৈ লোকেচন অনুমতিৰ প্ৰয়োজন হ'ব।`,
  IFSC:`প্ৰ'ট'টাইপত ডেমো IFSC SBIN0000000 ব্যৱহাৰ কৰা হৈছে। বাস্তৱ স্থানান্তৰৰ বাবে সদায় আপোনাৰ শাখাৰ চৰকাৰী IFSC ব্যৱহাৰ কৰক।`,
  ACCOUNT_TYPE:`এই প্ৰ'ট'টাইপত এটা ডেমো ছেভিংছ একাউণ্ট ব্যৱহাৰ কৰা হৈছে।`,
  ACCOUNT_OPENING: `নতুন একাউণ্ট খুলিবলৈ আপোনাক বৈধ পৰিচয় প্ৰমাণ (যেনে আধাৰ কাৰ্ড, PAN বা পাছপ'ৰ্ট) আৰু বৰ্তমানৰ ঠিকনাৰ প্ৰমাণৰ প্ৰয়োজন হ'ব। অনুগ্ৰহ কৰি মূল নথিপত্ৰসমূহ লৈ নিকটতম শাখালৈ যাওক।`,
  HOLIDAY_BANK: `SBI বেংকৰ শাখাসমূহ সাধাৰণতে সকলো দেওবাৰ আৰু প্ৰতি মাহৰ দ্বিতীয় আৰু চতুৰ্থ শনিবাৰে বন্ধ থাকে। ৰাজহুৱা, ৰাষ্ট্ৰীয় আৰু আঞ্চলিক চৰকাৰী বন্ধৰ সম্পূৰ্ণ তালিকাৰ বাবে SBI-ৰ চৰকাৰী 'Holiday Calendar' চাওক, কিয়নো উৎসৱৰ তাৰিখ ৰাজ্য অনুসৰি বেলেগ হ'ব পাৰে।`,

  MAX_BALANCE:`সকলো SBI একাউণ্টৰ বাবে একেটা সৰ্বোচ্চ বেলেঞ্চ নিৰ্ধাৰিত নহয়। ই একাউণ্টৰ ধৰণ আৰু ইয়াৰ নিয়মৰ ওপৰত নিৰ্ভৰ কৰে। ভইচ এচিষ্টেণ্টৰ পৰা কোনো নিৰ্দিষ্ট পৰিমাণৰ ওপৰত নিৰ্ভৰ নকৰিব।`,
  MINIMUM_BALANCE:`ন্যূনতম বেলেঞ্চৰ নিয়ম একাউণ্টৰ ধৰণ অনুসৰি বেলেগ হ'ব পাৰে। আপোনাৰ নিৰ্দিষ্ট ছেভিংছ প্ৰডাক্টৰ চৰকাৰী নিয়ম পৰীক্ষা কৰক।`,
  UPI_FAILED:`যদি UPI পেমেণ্ট বিফল হৈছে, প্ৰথমে লেনদেনৰ স্থিতি আৰু আপোনাৰ একাউণ্টৰ পৰা ধন কটা হৈছে নে নাই পৰীক্ষা কৰক। প্ৰয়োজন হ'লে লেনদেন ID সংৰক্ষণ কৰি চৰকাৰী UPI/বেংক চেনেলৰ জৰিয়তে অভিযোগ দাখিল কৰক।`,
  UPI_PENDING:`যদি UPI পেমেণ্ট পেণ্ডিং হৈ আছে, তৎক্ষণাত পুনৰ পেমেণ্ট নকৰিব। লেনদেনৰ স্থিতি পৰীক্ষা কৰক আৰু স্থিতি স্পষ্ট হোৱাৰ পিছত বেনিফিচিয়াৰী পৰীক্ষা কৰক।`,
  CREDIT_CARD_DOCUMENTS: `ক্ৰেডিট কাৰ্ড লাভ কৰিবলৈ আপোনাক পৰিচয় প্ৰমাণ (PAN কাৰ্ড, আধাৰ কাৰ্ড), বৰ্তমানৰ ঠিকনাৰ প্ৰমাণ আৰু আয়ৰ প্ৰমাণ (যেনে যোৱা ৩ মাহৰ দৰমহাৰ স্লিপ, বেংক ষ্টেটমেণ্ট বা শেহতীয়া ITR)ৰ প্ৰয়োজন হ'ব।`,
  LOAN_DOCUMENTS: `ঋণৰ বাবে আবেদন কৰিবলৈ সাধাৰণতে পৰিচয় প্ৰমাণ (আধাৰ, PAN), ঠিকনাৰ প্ৰমাণ, যোৱা ৬ মাহৰ বেংক ষ্টেটমেণ্ট আৰু আয়ৰ প্ৰমাণ (যেনে দৰমহাৰ স্লিপ, Form 16 বা ITR)ৰ প্ৰয়োজন হয়। সঠিক নথিপত্ৰৰ তালিকা ঋণৰ ধৰণ অনুসৰি বেলেগ হ'ব পাৰে।`,

  UPI_NOT_RECEIVED:`যদি আপোনাৰ একাউণ্টৰ পৰা ধন কটা গৈছে কিন্তু গ্ৰাহকে ধন লাভ কৰা নাই, তেন্তে লেনদেন ID সংৰক্ষণ কৰক আৰু চৰকাৰী UPI এপৰ dispute/complaint বিকল্প ব্যৱহাৰ কৰক।`,
  ATM_CASH_NOT_RECEIVED:`যদি ATM-এ নগদ ধন নিদিলে কিন্তু আপোনাৰ একাউণ্টৰ পৰা ধন কটা গ'ল, তেন্তে লেনদেন ID/ৰচিদ সংৰক্ষণ কৰক আৰু বেংকৰ ওচৰত ATM dispute দাখিল কৰক।`,
  CARD_BLOCK:`যদি আপোনাৰ ডেবিট কাৰ্ড হেৰাইছে বা চুৰি হৈছে, তেন্তে চৰকাৰী বেংক চেনেলৰ জৰিয়তে তৎক্ষণাত কাৰ্ডটো block/hotlist কৰক আৰু replacementৰ বাবে অনুৰোধ কৰক।`,
  PIN:`যদি আপুনি PIN পাহৰি গৈছে, তেন্তে চৰকাৰী ATM/ম'বাইল/ইণ্টাৰনেট বেংকিঙৰ reset process ব্যৱহাৰ কৰক। কেতিয়াও আপোনাৰ PIN আন কাৰোবাৰ সৈতে শ্বেয়াৰ নকৰিব।`,
  KYC: `KYC সম্পূৰ্ণ বা আপডেট কৰিবলৈ আপোনাৰ বৈধ পৰিচয় আৰু ঠিকনাৰ প্ৰমাণ লৈ নিকটতম SBI শাখালৈ যাওক। সুৰক্ষাৰ বাবে কেতিয়াও আপোনাৰ OTP বা PIN আন কাৰোবাৰ সৈতে শ্বেয়াৰ নকৰিব।`,

  NOMINEE:`Nominee যোগ বা সলনি কৰিবলৈ বেংকৰ চৰকাৰী প্ৰক্ৰিয়া বা শাখা ব্যৱহাৰ কৰক।`,
  CHEQUE:`চেক বুকৰ বাবে চৰকাৰী বেংকিং চেনেলৰ জৰিয়তে অনুৰোধ কৰিব পাৰে। কেতিয়াও চেকত OTP, PIN বা লগইন তথ্য লিখিব নালাগে।`,
  CASH_DEPOSIT:`নগদ ধন জমা দিবলৈ সমৰ্থিত শাখাৰ কাউণ্টাৰ বা cash-deposit machine ব্যৱহাৰ কৰক আৰু ৰচিদ সংৰক্ষণ কৰক।`,
  CASH_WITHDRAWAL:`আপুনি ATM বা শাখাৰ পৰা নগদ ধন উলিয়াব পাৰে। কেতিয়াও PIN শ্বেয়াৰ নকৰিব আৰু লেনদেনৰ ৰচিদ সংৰক্ষণ কৰক।`,
  CARD_LIMIT:`ডেবিট কাৰ্ড আৰু ATMৰ সীমা কাৰ্ড/একাউণ্টৰ ধৰণৰ ওপৰত নিৰ্ভৰ কৰে। আপোনাৰ চৰকাৰী কাৰ্ডৰ limit পৰীক্ষা কৰক; প্ৰ'ট'টাইপে কোনো এটা সাৰ্বজনীন limit ধৰি নলয়।`,
  TRANSFER_LIMIT:`UPI আৰু fund-transferৰ limit বেংক, একাউণ্ট আৰু payment method অনুসৰি বেলেগ হ'ব পাৰে। ধন স্থানান্তৰ কৰাৰ আগতে আপোনাৰ চৰকাৰী এপত বৰ্তমানৰ limit পৰীক্ষা কৰক।`,
  CHARGES:`বেংকৰ charges সেৱা আৰু একাউণ্টৰ ধৰণৰ ওপৰত নিৰ্ভৰ কৰে। কোনো fee amountৰ ওপৰত নিৰ্ভৰ কৰাৰ আগতে বৰ্তমানৰ চৰকাৰী schedule পৰীক্ষা কৰক।`,
  INTEREST:`Savings আৰু FD-ৰ interest rate প্ৰডাক্টৰ ওপৰত নিৰ্ভৰ কৰে আৰু সলনি হ'ব পাৰে। সিদ্ধান্ত লোৱাৰ আগতে বৰ্তমানৰ চৰকাৰী rate পৰীক্ষা কৰক।`,
  FD:`Fixed Deposit-ত নিৰ্বাচিত সময়ৰ বাবে ধন জমা ৰখা হয় আৰু interest লাভ কৰা হয়। Rate আৰু premature-withdrawalৰ নিয়ম প্ৰডাক্ট অনুসৰি বেলেগ হয়।`,
  LOAN: `আপুনি YONO এপ বা ইণ্টাৰনেট বেংকিঙৰ জৰিয়তে Home Loan, Personal Loan, Car Loan বা Education Loanৰ বাবে অনলাইন আবেদন কৰিব পাৰে। যোগ্যতা আৰু প্ৰয়োজনীয় নথিপত্ৰৰ বিষয়ে জানিবলৈ নিকটতম শাখালৈ যাওক।`,

  LOAN_EMI:`আপোনাৰ EMI আৰু due date আপোনাৰ loan accountৰ ওপৰত নিৰ্ভৰ কৰে। এই ডেমোৱে কোনো নিৰ্দিষ্ট EMI অনুমান কৰি নকয়; চৰকাৰী loan statement/appত পৰীক্ষা কৰক।`,
  MOBILE_BANKING:`ম'বাইল/নেট বেংকিঙৰ বাবে কেৱল চৰকাৰী বেংক এপ বা ৱেবছাইট ব্যৱহাৰ কৰক। অচিনাকি লিংকত login details নিদিব।`,
  PASSWORD:`যদি আপুনি password পাহৰি গৈছে, তেন্তে চৰকাৰী password-reset flow ব্যৱহাৰ কৰক। কেতিয়াও password, OTP, PIN বা CVV শ্বেয়াৰ নকৰিব।`,
  FRAUD:`যদি কোনো অননুমোদিত লেনদেন দেখা যায়, তেন্তে প্ৰভাৱিত কাৰ্ড/একাউণ্টটো তৎক্ষণাত সুৰক্ষিত কৰক, চৰকাৰী বেংক চেনেলৰ জৰিয়তে report কৰক আৰু লেনদেনৰ তথ্য সংৰক্ষণ কৰক। কেতিয়াও OTP বা PIN শ্বেয়াৰ নকৰিব।`,
  COMPLAINT:`অভিযোগ দাখিল কৰিবলৈ চৰকাৰী বেংকৰ grievance/customer-care channel বা শাখা ব্যৱহাৰ কৰক। Complaint/reference number সংৰক্ষণ কৰক।`,
  ACCOUNT_STATUS:`ডেমো একাউণ্টৰ status Active। আপোনাৰ প্ৰকৃত একাউণ্টৰ status চৰকাৰী বেংকিং চেনেলৰ জৰিয়তে পৰীক্ষা কৰক।`,
  BANK_DETAILS:`এই প্ৰ'ট'টাইপত একাউণ্ট, পেমেণ্ট, কাৰ্ড, KYC, শাখা আৰু গ্ৰাহক সুৰক্ষাৰ সৈতে জড়িত SBI voice-banking use cases প্ৰদৰ্শন কৰা হৈছে।`,
  HELP:`আপুনি balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud আৰু complaintৰ বিষয়ে প্ৰশ্ন সুধিব পাৰে।`,
  UNKNOWN_INTENT:`মই এই প্ৰশ্নটো সম্পূৰ্ণৰূপে বুজি নাপালোঁ। সহজ ভাষাত পুনৰ সুধিবলৈ চেষ্টা কৰক, যেনে “মোৰ balance কিমান?”, “মোৰ UPI payment pending হৈ আছে”, “মোৰ card হেৰাইছে”, বা “নিকটতম ATM ক'ত আছে?”`
},
mr: {
  CHECK_BALANCE:`तुमच्या डेमो सेव्हिंग्ज अकाउंटमध्ये उपलब्ध शिल्लक ₹१२,५०० आहे. हा प्रोटोटाइपसाठी वापरलेला मॉक डेटा आहे.`,
  CREDIT_CARD_APPLICATION:`क्रेडिट कार्डसाठी अर्ज करण्यासाठी तुम्ही YONO अॅप किंवा इंटरनेट बँकिंगद्वारे ऑनलाइन अर्ज करू शकता. पर्यायाने, तुमचे उत्पन्न आणि ओळखपत्र घेऊन जवळच्या शाखेत जाऊ शकता.`,
  DEBIT_CARD_APPLICATION:`नवीन डेबिट कार्डसाठी अर्ज करण्यासाठी YONO अॅप किंवा इंटरनेट बँकिंगमध्ये लॉग इन करून 'Card Services' मध्ये जाऊन विनंती सबमिट करू शकता. तुम्ही तुमच्या होम ब्रँचलाही भेट देऊन ऑफलाइन अर्ज करू शकता.`,

  ACCOUNT_NUMBER:`तुमच्या डेमो अकाउंट नंबरचे शेवटचे चार अंक १२३४ आहेत. सुरक्षिततेच्या कारणास्तव संपूर्ण अकाउंट नंबर सांगितला जात नाही.`,
  MINI_STATEMENT:`अलीकडील व्यवहार: १४ ऑगस्ट रोजी ₹५,००० रोख जमा, १२ ऑगस्ट रोजी ₹५०० UPI पेमेंट आणि १० ऑगस्ट रोजी ₹२,००० ATM मधून पैसे काढले.`,
  BANK_TIMINGS:`या डेमोसाठी शाखेची वेळ सकाळी १० ते संध्याकाळी ४ वाजेपर्यंत आहे. सुट्टीच्या दिवशी वेळ वेगळी असू शकते.`,
  NEARBY_BRANCH:`या प्रोटोटाइप डेमोमध्ये तुमची जवळची शाखा सिव्हिल लाइन्स, प्रयागराज अशी दाखवली आहे. प्रत्यक्ष अंतर आणि लाइव्ह ट्रॅकिंगसाठी मॅप API आणि लोकेशनची परवानगी जोडावी लागेल.`,

  DEBIT_CARD_DOCUMENTS:`तुमचे बँक अकाउंट पूर्णपणे KYC अपडेट केलेले असल्यास, सामान्यतः डेबिट कार्डसाठी स्वतंत्र कागदपत्रांची आवश्यकता नसते. नवीन अकाउंटसाठी सामान्य ओळखपत्र (आधार, PAN) आणि पत्त्याचा पुरावा पुरेसा असतो.`,
  KYC_DOCUMENTS:`KYC पूर्ण करण्यासाठी तुम्हाला वैध ओळखपत्र (उदा. आधार कार्ड, PAN कार्ड, मतदार ओळखपत्र किंवा पासपोर्ट) आणि सध्याच्या पत्त्याचा पुरावा आवश्यक आहे. कृपया ही मूळ कागदपत्रे आणि त्यांच्या प्रती घेऊन जवळच्या शाखेत जा.`,

  ATM:`या डेमोमध्ये सिव्हिल लाइन्स, प्रयागराज येथील SBI ATM दाखवला आहे. प्रत्यक्ष ATM शोधण्यासाठी लोकेशनची परवानगी आवश्यक आहे.`,
  IFSC:`प्रोटोटाइपमध्ये डेमो IFSC SBIN0000000 वापरला आहे. प्रत्यक्ष ट्रान्सफरसाठी नेहमी तुमच्या शाखेचा अधिकृत IFSC वापरा.`,
  ACCOUNT_TYPE:`या प्रोटोटाइपमध्ये डेमो सेव्हिंग्ज अकाउंट वापरले आहे.`,
  ACCOUNT_OPENING:`नवीन अकाउंट उघडण्यासाठी तुम्हाला वैध ओळखपत्र (उदा. आधार कार्ड, PAN किंवा पासपोर्ट) आणि सध्याच्या पत्त्याचा पुरावा आवश्यक आहे. कृपया मूळ कागदपत्रे घेऊन जवळच्या शाखेत जा.`,
  HOLIDAY_BANK:`SBI बँकेच्या शाखा सर्व रविवारी आणि प्रत्येक महिन्याच्या दुसऱ्या व चौथ्या शनिवारी बंद असतात. सार्वजनिक, राष्ट्रीय आणि प्रादेशिक सुट्ट्यांच्या संपूर्ण यादीसाठी SBI चे अधिकृत 'Holiday Calendar' तपासा, कारण सणांच्या तारखा राज्यानुसार बदलू शकतात.`,

  MAX_BALANCE:`सर्व SBI अकाउंटसाठी एकच सार्वत्रिक कमाल शिल्लक नसते. ती अकाउंटच्या प्रकारावर आणि त्याच्या नियमांवर अवलंबून असते. व्हॉइस असिस्टंटने सांगितलेल्या ठराविक रकमेवर अवलंबून राहू नका.`,
  MINIMUM_BALANCE:`किमान शिल्लक ठेवण्याचे नियम अकाउंटच्या प्रकारानुसार बदलतात. तुमच्या विशिष्ट सेव्हिंग्ज प्रॉडक्टचे अधिकृत नियम तपासा.`,
  UPI_FAILED:`UPI पेमेंट अयशस्वी झाल्यास प्रथम व्यवहाराची स्थिती आणि तुमच्या अकाउंटमधून पैसे वजा झाले आहेत का ते तपासा. आवश्यक असल्यास व्यवहार ID जतन करून अधिकृत UPI/बँक चॅनेलद्वारे तक्रार करा.`,
  UPI_PENDING:`UPI पेमेंट प्रलंबित असल्यास लगेच पुन्हा पेमेंट करू नका. व्यवहाराची स्थिती तपासा आणि स्थिती स्पष्ट झाल्यानंतर लाभार्थ्याची माहिती पडताळा.`,
  CREDIT_CARD_DOCUMENTS:`क्रेडिट कार्ड मिळवण्यासाठी तुम्हाला ओळखपत्र (PAN कार्ड, आधार कार्ड), सध्याच्या पत्त्याचा पुरावा आणि उत्पन्नाचा पुरावा (उदा. मागील ३ महिन्यांच्या पगाराच्या स्लिप्स, बँक स्टेटमेंट किंवा नवीनतम ITR) आवश्यक असेल.`,
  LOAN_DOCUMENTS:`कर्जासाठी अर्ज करताना सामान्यतः ओळखपत्र (आधार, PAN), पत्त्याचा पुरावा, मागील ६ महिन्यांचे बँक स्टेटमेंट आणि उत्पन्नाचा पुरावा (उदा. पगाराच्या स्लिप्स, Form 16 किंवा ITR) आवश्यक असतो. अचूक कागदपत्रांची यादी कर्जाच्या प्रकारानुसार बदलू शकते.`,

  UPI_NOT_RECEIVED:`तुमच्या अकाउंटमधून पैसे वजा झाले पण प्राप्तकर्त्याला पैसे मिळाले नसतील, तर व्यवहार ID जतन करा आणि अधिकृत UPI अॅपमधील dispute/complaint पर्याय वापरा.`,
  ATM_CASH_NOT_RECEIVED:`ATM मधून पैसे मिळाले नाहीत पण तुमच्या अकाउंटमधून पैसे वजा झाले असतील, तर व्यवहार ID/पावती जतन करा आणि बँकेकडे ATM dispute दाखल करा.`,
  CARD_BLOCK:`तुमचे डेबिट कार्ड हरवले किंवा चोरीला गेले असल्यास अधिकृत बँक चॅनेलद्वारे ते त्वरित block/hotlist करा आणि replacement साठी विनंती करा.`,
  PIN:`तुम्ही PIN विसरला असल्यास अधिकृत ATM/मोबाइल/इंटरनेट बँकिंग reset प्रक्रिया वापरा. तुमचा PIN कधीही कोणाशीही शेअर करू नका.`,
  KYC:`KYC पूर्ण किंवा अपडेट करण्यासाठी तुमचा वैध ओळखपत्र आणि पत्त्याचा पुरावा घेऊन जवळच्या SBI शाखेत जा. सुरक्षिततेसाठी तुमचा OTP किंवा PIN कधीही कोणाशीही शेअर करू नका.`,

  NOMINEE:`Nominee जोडण्यासाठी किंवा बदलण्यासाठी बँकेची अधिकृत प्रक्रिया किंवा शाखा वापरा.`,
  CHEQUE:`चेकबुकसाठी अधिकृत बँकिंग चॅनेलद्वारे विनंती करू शकता. चेकवर कधीही OTP, PIN किंवा लॉगिन माहिती लिहू नका.`,
  CASH_DEPOSIT:`रोख रक्कम जमा करण्यासाठी अधिकृत शाखेचा काउंटर किंवा cash-deposit machine वापरा आणि पावती जतन करा.`,
  CASH_WITHDRAWAL:`तुम्ही ATM किंवा शाखेतून रोख रक्कम काढू शकता. तुमचा PIN कधीही शेअर करू नका आणि व्यवहाराची पावती जतन करा.`,
  CARD_LIMIT:`डेबिट कार्ड आणि ATM मर्यादा कार्ड/अकाउंटच्या प्रकारावर अवलंबून असतात. तुमची अधिकृत कार्ड limit तपासा; प्रोटोटाइप कोणतीही एक सार्वत्रिक limit गृहीत धरत नाही.`,
  TRANSFER_LIMIT:`UPI आणि fund-transfer limits बँक, अकाउंट आणि payment method नुसार बदलू शकतात. पैसे ट्रान्सफर करण्यापूर्वी तुमच्या अधिकृत अॅपमध्ये सध्याची limit तपासा.`,
  CHARGES:`बँकेचे charges सेवा आणि अकाउंटच्या प्रकारावर अवलंबून असतात. कोणत्याही शुल्काच्या रकमेवर अवलंबून राहण्यापूर्वी सध्याचे अधिकृत शुल्कपत्रक तपासा.`,
  INTEREST:`Savings आणि FD चे interest rates प्रॉडक्टनुसार बदलतात आणि ते बदलू शकतात. निर्णय घेण्यापूर्वी सध्याचा अधिकृत rate तपासा.`,
  FD:`Fixed Deposit मध्ये निवडलेल्या कालावधीसाठी पैसे जमा ठेवले जातात आणि त्यावर व्याज मिळते. Rates आणि premature-withdrawal चे नियम प्रॉडक्टनुसार बदलतात.`,
  LOAN:`तुम्ही YONO अॅप किंवा इंटरनेट बँकिंगद्वारे Home Loan, Personal Loan, Car Loan किंवा Education Loan साठी ऑनलाइन अर्ज करू शकता. पात्रता आणि आवश्यक कागदपत्रांची माहिती घेण्यासाठी जवळच्या शाखेला भेट द्या.`,

  LOAN_EMI:`तुमचा EMI आणि due date तुमच्या loan account वर अवलंबून असतो. हा डेमो अचूक EMI गृहीत धरत नाही; अधिकृत loan statement/app मध्ये तपासा.`,
  MOBILE_BANKING:`मोबाइल/नेट बँकिंगसाठी फक्त अधिकृत बँक अॅप किंवा वेबसाइट वापरा. अनोळखी लिंकवर login details देऊ नका.`,
  PASSWORD:`तुम्ही password विसरला असल्यास अधिकृत password-reset प्रक्रिया वापरा. तुमचा password, OTP, PIN किंवा CVV कधीही शेअर करू नका.`,
  FRAUD:`अनधिकृत व्यवहार आढळल्यास संबंधित कार्ड/अकाउंट त्वरित सुरक्षित करा, अधिकृत बँक चॅनेलद्वारे तक्रार करा आणि व्यवहाराची माहिती जतन करा. OTP किंवा PIN कधीही शेअर करू नका.`,
  COMPLAINT:`तक्रार नोंदवण्यासाठी अधिकृत बँकेचे grievance/customer-care channel किंवा शाखा वापरा. Complaint/reference number जतन करा.`,
  ACCOUNT_STATUS:`डेमो अकाउंटचा status Active आहे. तुमच्या वास्तविक अकाउंटचा status अधिकृत बँकिंग चॅनेलद्वारे तपासा.`,
  BANK_DETAILS:`या प्रोटोटाइपमध्ये अकाउंट, पेमेंट, कार्ड, KYC, शाखा आणि ग्राहक सुरक्षेशी संबंधित SBI voice-banking use cases दाखवले आहेत.`,
  HELP:`तुम्ही balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud आणि complaint याबद्दल प्रश्न विचारू शकता.`,
  UNKNOWN_INTENT:`मला तुमचा प्रश्न पूर्णपणे समजला नाही. सोप्या शब्दांत पुन्हा विचारण्याचा प्रयत्न करा, जसे “माझा balance किती आहे?”, “माझे UPI payment pending आहे”, “माझे card हरवले आहे” किंवा “जवळचा ATM कुठे आहे?”`
},
 bn: {
  CHECK_BALANCE:`আপনার ডেমো সেভিংস অ্যাকাউন্টের উপলব্ধ ব্যালেন্স ₹১২,৫০০। এটি প্রোটোটাইপের জন্য ব্যবহৃত মক ডেটা।`,
  CREDIT_CARD_APPLICATION:`ক্রেডিট কার্ডের জন্য আবেদন করতে YONO অ্যাপ বা ইন্টারনেট ব্যাঙ্কিংয়ের মাধ্যমে অনলাইনে আবেদন করতে পারেন। বিকল্পভাবে, আপনার আয় ও পরিচয়ের প্রমাণপত্র নিয়ে নিকটতম শাখায় যেতে পারেন।`,
  DEBIT_CARD_APPLICATION:`নতুন ডেবিট কার্ডের জন্য আবেদন করতে YONO অ্যাপ বা ইন্টারনেট ব্যাঙ্কিংয়ে লগ ইন করে 'Card Services'-এ গিয়ে অনুরোধ জমা দিতে পারেন। আপনি আপনার হোম ব্রাঞ্চে গিয়েও আবেদন করতে পারেন।`,

  ACCOUNT_NUMBER:`আপনার ডেমো অ্যাকাউন্ট নম্বরের শেষ চারটি সংখ্যা ১২৩৪। নিরাপত্তার কারণে সম্পূর্ণ অ্যাকাউন্ট নম্বর বলা হয় না।`,
  MINI_STATEMENT:`সাম্প্রতিক লেনদেন: ১৪ আগস্ট ₹৫,০০০ নগদ জমা, ১২ আগস্ট ₹৫০০ UPI পেমেন্ট এবং ১০ আগস্ট ₹২,০০০ ATM থেকে উত্তোলন।`,
  BANK_TIMINGS:`এই ডেমোর জন্য শাখার সময় সকাল ১০টা থেকে বিকেল ৪টা। ছুটির দিনে সময় পরিবর্তিত হতে পারে।`,
  NEARBY_BRANCH:`এই প্রোটোটাইপ ডেমোতে আপনার নিকটতম শাখা সিভিল লাইন্স, প্রয়াগরাজ হিসেবে দেখানো হয়েছে। রিয়েল-টাইম দূরত্ব ও লাইভ ট্র্যাকিংয়ের জন্য ম্যাপ API এবং লোকেশন অনুমতি যোগ করতে হবে।`,

  DEBIT_CARD_DOCUMENTS:`সাধারণত আপনার ব্যাংক অ্যাকাউন্টের KYC সম্পূর্ণ আপডেট করা থাকলে ডেবিট কার্ডের জন্য আলাদা নথির প্রয়োজন হয় না। নতুন অ্যাকাউন্টের ক্ষেত্রে সাধারণ পরিচয়পত্র (আধার, PAN) এবং ঠিকানার প্রমাণ যথেষ্ট।`,
  KYC_DOCUMENTS:`KYC সম্পূর্ণ করতে আপনার বৈধ পরিচয়পত্র (যেমন আধার কার্ড, PAN, ভোটার ID বা পাসপোর্ট) এবং বর্তমান ঠিকানার প্রমাণ লাগবে। অনুগ্রহ করে এই মূল নথিগুলি ও তাদের ফটোকপি নিয়ে নিকটতম শাখায় যান।`,

  ATM:`এই ডেমোতে সিভিল লাইন্স, প্রয়াগরাজের একটি SBI ATM দেখানো হয়েছে। বাস্তব ATM খুঁজে পেতে লোকেশন অনুমতি প্রয়োজন।`,
  IFSC:`প্রোটোটাইপে ডেমো IFSC SBIN0000000 ব্যবহার করা হয়েছে। বাস্তব ট্রান্সফারের জন্য সর্বদা আপনার শাখার সরকারি IFSC ব্যবহার করুন।`,
  ACCOUNT_TYPE:`এই প্রোটোটাইপে একটি ডেমো সেভিংস অ্যাকাউন্ট ব্যবহার করা হয়েছে।`,
  ACCOUNT_OPENING:`নতুন অ্যাকাউন্ট খুলতে আপনার বৈধ পরিচয়পত্র (যেমন আধার কার্ড, PAN বা পাসপোর্ট) এবং বর্তমান ঠিকানার প্রমাণ লাগবে। অনুগ্রহ করে মূল নথিগুলি নিয়ে নিকটতম শাখায় যান।`,
  HOLIDAY_BANK:`SBI ব্যাংকের শাখাগুলি সাধারণত প্রতি রবিবার এবং প্রতি মাসের দ্বিতীয় ও চতুর্থ শনিবার বন্ধ থাকে। সরকারি, জাতীয় ও আঞ্চলিক ছুটির সম্পূর্ণ তালিকার জন্য SBI-এর সরকারি 'Holiday Calendar' দেখুন, কারণ উৎসবের তারিখ রাজ্য অনুযায়ী পরিবর্তিত হতে পারে।`,

  MAX_BALANCE:`সব SBI অ্যাকাউন্টের জন্য একটি নির্দিষ্ট সর্বোচ্চ ব্যালেন্স নেই। এটি অ্যাকাউন্টের ধরন ও তার নিয়মের উপর নির্ভর করে। ভয়েস অ্যাসিস্ট্যান্টের দেওয়া কোনো নির্দিষ্ট পরিমাণের উপর নির্ভর করবেন না।`,
  MINIMUM_BALANCE:`ন্যূনতম ব্যালেন্সের নিয়ম অ্যাকাউন্টের ধরন অনুযায়ী পরিবর্তিত হতে পারে। আপনার নির্দিষ্ট সেভিংস প্রোডাক্টের সরকারি নিয়ম দেখুন।`,
  UPI_FAILED:`যদি UPI পেমেন্ট ব্যর্থ হয়, প্রথমে লেনদেনের স্ট্যাটাস এবং আপনার অ্যাকাউন্ট থেকে টাকা কাটা হয়েছে কি না তা পরীক্ষা করুন। প্রয়োজন হলে লেনদেন ID সংরক্ষণ করে সরকারি UPI/ব্যাংক চ্যানেলের মাধ্যমে অভিযোগ করুন।`,
  UPI_PENDING:`যদি UPI পেমেন্ট পেন্ডিং থাকে, সঙ্গে সঙ্গে আবার পেমেন্ট করবেন না। লেনদেনের স্ট্যাটাস পরীক্ষা করুন এবং স্ট্যাটাস পরিষ্কার হওয়ার পরে বেনিফিশিয়ারির তথ্য যাচাই করুন।`,
  CREDIT_CARD_DOCUMENTS:`ক্রেডিট কার্ড পেতে আপনার পরিচয়পত্র (PAN কার্ড, আধার কার্ড), বর্তমান ঠিকানার প্রমাণ এবং আয়ের প্রমাণ (যেমন গত ৩ মাসের বেতন স্লিপ, ব্যাংক স্টেটমেন্ট বা সর্বশেষ ITR) লাগবে।`,
  LOAN_DOCUMENTS:`ঋণের জন্য আবেদন করতে সাধারণত পরিচয়পত্র (আধার, PAN), ঠিকানার প্রমাণ, গত ৬ মাসের ব্যাংক স্টেটমেন্ট এবং আয়ের প্রমাণ (যেমন বেতন স্লিপ, Form 16 বা ITR) লাগবে। সঠিক নথির তালিকা ঋণের ধরন অনুযায়ী পরিবর্তিত হতে পারে।`,

  UPI_NOT_RECEIVED:`আপনার অ্যাকাউন্ট থেকে টাকা কেটে নেওয়া হলেও প্রাপক টাকা না পেলে লেনদেন ID সংরক্ষণ করুন এবং সরকারি UPI অ্যাপের dispute/complaint অপশন ব্যবহার করুন।`,
  ATM_CASH_NOT_RECEIVED:`ATM থেকে টাকা না বের হলেও আপনার অ্যাকাউন্ট থেকে টাকা কেটে গেলে লেনদেন ID/রসিদ সংরক্ষণ করুন এবং ব্যাংকের কাছে ATM dispute দাখিল করুন।`,
  CARD_BLOCK:`আপনার ডেবিট কার্ড হারিয়ে গেলে বা চুরি হলে সরকারি ব্যাংক চ্যানেলের মাধ্যমে অবিলম্বে কার্ডটি block/hotlist করুন এবং replacement-এর জন্য অনুরোধ করুন।`,
  PIN:`আপনি PIN ভুলে গেলে সরকারি ATM/মোবাইল/ইন্টারনেট ব্যাংকিংয়ের reset process ব্যবহার করুন। কখনও আপনার PIN কারও সঙ্গে শেয়ার করবেন না।`,
  KYC:`KYC সম্পূর্ণ বা আপডেট করতে আপনার বৈধ পরিচয় ও ঠিকানার প্রমাণ নিয়ে নিকটতম SBI শাখায় যান। নিরাপত্তার কারণে কখনও আপনার OTP বা PIN কারও সঙ্গে শেয়ার করবেন না।`,

  NOMINEE:`Nominee যোগ বা পরিবর্তন করতে ব্যাংকের সরকারি প্রক্রিয়া বা শাখা ব্যবহার করুন।`,
  CHEQUE:`চেকবুকের জন্য সরকারি ব্যাংকিং চ্যানেলের মাধ্যমে অনুরোধ করতে পারেন। কখনও চেকে OTP, PIN বা লগইন তথ্য লিখবেন না।`,
  CASH_DEPOSIT:`নগদ জমা দিতে অনুমোদিত শাখার কাউন্টার বা cash-deposit machine ব্যবহার করুন এবং রসিদ সংরক্ষণ করুন।`,
  CASH_WITHDRAWAL:`আপনি ATM বা শাখা থেকে নগদ টাকা তুলতে পারেন। কখনও PIN শেয়ার করবেন না এবং লেনদেনের রসিদ সংরক্ষণ করুন।`,
  CARD_LIMIT:`ডেবিট কার্ড ও ATM-এর সীমা কার্ড/অ্যাকাউন্টের ধরন অনুযায়ী পরিবর্তিত হয়। আপনার সরকারি কার্ডের limit পরীক্ষা করুন; প্রোটোটাইপ কোনো একটি সর্বজনীন limit ধরে নেয় না।`,
  TRANSFER_LIMIT:`UPI এবং fund-transfer-এর limit ব্যাংক, অ্যাকাউন্ট ও payment method অনুযায়ী পরিবর্তিত হতে পারে। টাকা ট্রান্সফারের আগে আপনার সরকারি অ্যাপে বর্তমান limit পরীক্ষা করুন।`,
  CHARGES:`ব্যাংকের charges পরিষেবা ও অ্যাকাউন্টের ধরনের উপর নির্ভর করে। কোনো fee amount-এর উপর নির্ভর করার আগে বর্তমান সরকারি schedule পরীক্ষা করুন।`,
  INTEREST:`Savings এবং FD-এর interest rate প্রোডাক্টের উপর নির্ভর করে এবং পরিবর্তিত হতে পারে। সিদ্ধান্ত নেওয়ার আগে বর্তমান সরকারি rate পরীক্ষা করুন।`,
  FD:`Fixed Deposit-এ নির্দিষ্ট সময়ের জন্য টাকা জমা রাখা হয় এবং interest পাওয়া যায়। Rate ও premature-withdrawal-এর নিয়ম প্রোডাক্ট অনুযায়ী পরিবর্তিত হয়।`,
  LOAN:`আপনি YONO অ্যাপ বা ইন্টারনেট ব্যাংকিংয়ের মাধ্যমে Home Loan, Personal Loan, Car Loan বা Education Loan-এর জন্য অনলাইনে আবেদন করতে পারেন। যোগ্যতা ও প্রয়োজনীয় নথি সম্পর্কে জানতে নিকটতম শাখায় যান।`,

  LOAN_EMI:`আপনার EMI এবং due date আপনার loan account-এর উপর নির্ভর করে। এই ডেমো কোনো নির্দিষ্ট EMI অনুমান করে না; সরকারি loan statement/app-এ যাচাই করুন।`,
  MOBILE_BANKING:`মোবাইল/নেট ব্যাংকিংয়ের জন্য শুধুমাত্র সরকারি ব্যাংক অ্যাপ বা ওয়েবসাইট ব্যবহার করুন। অজানা লিঙ্কে login details দেবেন না।`,
  PASSWORD:`Password ভুলে গেলে সরকারি password-reset flow ব্যবহার করুন। কখনও password, OTP, PIN বা CVV শেয়ার করবেন না।`,
  FRAUD:`কোনও অননুমোদিত লেনদেন দেখা গেলে সংশ্লিষ্ট কার্ড/অ্যাকাউন্ট অবিলম্বে সুরক্ষিত করুন, সরকারি ব্যাংক চ্যানেলের মাধ্যমে রিপোর্ট করুন এবং লেনদেনের তথ্য সংরক্ষণ করুন। কখনও OTP বা PIN শেয়ার করবেন না।`,
  COMPLAINT:`অভিযোগ জানাতে সরকারি ব্যাংকের grievance/customer-care channel বা শাখা ব্যবহার করুন। Complaint/reference number সংরক্ষণ করুন।`,
  ACCOUNT_STATUS:`ডেমো অ্যাকাউন্টের status Active। আপনার প্রকৃত অ্যাকাউন্টের status সরকারি ব্যাংকিং চ্যানেলের মাধ্যমে যাচাই করুন।`,
  BANK_DETAILS:`এই প্রোটোটাইপে অ্যাকাউন্ট, পেমেন্ট, কার্ড, KYC, শাখা এবং গ্রাহক নিরাপত্তা সম্পর্কিত SBI voice-banking use cases প্রদর্শন করা হয়েছে।`,
  HELP:`আপনি balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud এবং complaint সম্পর্কে প্রশ্ন করতে পারেন।`,
  UNKNOWN_INTENT:`আমি প্রশ্নটি পুরোপুরি বুঝতে পারিনি। সহজ ভাষায় আবার জিজ্ঞাসা করুন, যেমন “আমার balance কত?”, “আমার UPI payment pending আছে”, “আমার card হারিয়ে গেছে”, অথবা “নিকটতম ATM কোথায়?”`
},
  gu: {
  CHECK_BALANCE:`તમારા ડેમો સેવિંગ્સ એકાઉન્ટમાં ઉપલબ્ધ બેલેન્સ ₹12,500 છે. આ પ્રોટોટાઇપ માટે ઉપયોગમાં લેવાયેલો મૉક ડેટા છે.`,
  CREDIT_CARD_APPLICATION:`ક્રેડિટ કાર્ડ માટે અરજી કરવા માટે તમે YONO એપ અથવા ઇન્ટરનેટ બેન્કિંગ દ્વારા ઑનલાઇન અરજી કરી શકો છો. વૈકલ્પિક રીતે, તમારી આવક અને ઓળખના પુરાવા સાથે નજીકની શાખાની મુલાકાત લઈ શકો છો.`,
  DEBIT_CARD_APPLICATION:`નવું ડેબિટ કાર્ડ મેળવવા માટે YONO એપ અથવા ઇન્ટરનેટ બેન્કિંગમાં લૉગિન કરીને 'Card Services' પર જઈને વિનંતી સબમિટ કરી શકો છો. તમે તમારી હોમ બ્રાન્ચની મુલાકાત લઈને ઑફલાઇન પણ અરજી કરી શકો છો.`,

  ACCOUNT_NUMBER:`તમારા ડેમો એકાઉન્ટ નંબરના છેલ્લા ચાર અંક 1234 છે. સુરક્ષાના કારણોસર સંપૂર્ણ એકાઉન્ટ નંબર જણાવવામાં આવતો નથી.`,
  MINI_STATEMENT:`તાજેતરના વ્યવહારો: 14 ઓગસ્ટે ₹5,000 રોકડ જમા, 12 ઓગસ્ટે ₹500 UPI પેમેન્ટ અને 10 ઓગસ્ટે ₹2,000 ATM ઉપાડ.`,
  BANK_TIMINGS:`આ ડેમો માટે શાખાનો સમય સવારે 10 વાગ્યાથી સાંજે 4 વાગ્યા સુધીનો છે. રજાના દિવસે સમય અલગ હોઈ શકે છે.`,
  NEARBY_BRANCH:`આ પ્રોટોટાઇપ ડેમોમાં તમારી નજીકની શાખા સિવિલ લાઇન્સ, પ્રયાગરાજ તરીકે દર્શાવવામાં આવી છે. વાસ્તવિક સમયનું અંતર અને લાઇવ ટ્રેકિંગ મેળવવા માટે મેપ API અને લોકેશન પરવાનગી ઉમેરવી પડશે.`,

  DEBIT_CARD_DOCUMENTS:`સામાન્ય રીતે, જો તમારું બેંક એકાઉન્ટ સંપૂર્ણપણે KYC અપડેટ થયેલું હોય, તો ડેબિટ કાર્ડ માટે અલગ દસ્તાવેજોની જરૂર હોતી નથી. નવા એકાઉન્ટ માટે સામાન્ય ઓળખ પુરાવો (આધાર, PAN) અને સરનામાનો પુરાવો પૂરતો છે.`,
  KYC_DOCUMENTS:`KYC પૂર્ણ કરવા માટે તમારે માન્ય ઓળખ પુરાવો (જેમ કે આધાર કાર્ડ, PAN કાર્ડ, મતદાર ID અથવા પાસપોર્ટ) અને વર્તમાન સરનામાનો પુરાવો જરૂરી રહેશે. કૃપા કરીને આ મૂળ દસ્તાવેજો અને તેમની નકલો સાથે નજીકની શાખાની મુલાકાત લો.`,

  ATM:`આ ડેમોમાં સિવિલ લાઇન્સ, પ્રયાગરાજ ખાતેનું SBI ATM દર્શાવવામાં આવ્યું છે. વાસ્તવિક ATM શોધવા માટે લોકેશન પરવાનગી જરૂરી છે.`,
  IFSC:`પ્રોટોટાઇપમાં ડેમો IFSC SBIN0000000 નો ઉપયોગ કરવામાં આવ્યો છે. વાસ્તવિક ટ્રાન્સફર માટે હંમેશા તમારી શાખાનો અધિકૃત IFSC ઉપયોગ કરો.`,
  ACCOUNT_TYPE:`આ પ્રોટોટાઇપમાં ડેમો સેવિંગ્સ એકાઉન્ટનો ઉપયોગ કરવામાં આવ્યો છે.`,
  ACCOUNT_OPENING:`નવું એકાઉન્ટ ખોલવા માટે તમારે માન્ય ઓળખ પુરાવો (જેમ કે આધાર કાર્ડ, PAN અથવા પાસપોર્ટ) અને વર્તમાન સરનામાનો પુરાવો જરૂરી રહેશે. કૃપા કરીને મૂળ દસ્તાવેજો સાથે નજીકની શાખાની મુલાકાત લો.`,
  HOLIDAY_BANK:`SBI બેંકની શાખાઓ તમામ રવિવારે અને દર મહિનાના બીજા તથા ચોથા શનિવારે બંધ રહે છે. જાહેર, રાષ્ટ્રીય અને પ્રાદેશિક રજાઓની સંપૂર્ણ યાદી માટે SBIનું અધિકૃત 'Holiday Calendar' તપાસો, કારણ કે તહેવારોની તારીખો રાજ્ય પ્રમાણે અલગ હોઈ શકે છે.`,

  MAX_BALANCE:`તમામ SBI એકાઉન્ટ માટે એક નિશ્ચિત મહત્તમ બેલેન્સ હોતું નથી. તે એકાઉન્ટના પ્રકાર અને તેના નિયમો પર આધારિત હોય છે. વૉઇસ આસિસ્ટન્ટ દ્વારા આપવામાં આવેલી કોઈ નિશ્ચિત રકમ પર આધાર રાખશો નહીં.`,
  MINIMUM_BALANCE:`ન્યૂનતમ બેલેન્સના નિયમો એકાઉન્ટના પ્રકાર પ્રમાણે બદલાય છે. તમારા ચોક્કસ સેવિંગ્સ પ્રોડક્ટના અધિકૃત નિયમો તપાસો.`,
  UPI_FAILED:`જો UPI પેમેન્ટ નિષ્ફળ જાય, તો પહેલા ટ્રાન્ઝેક્શનની સ્થિતિ અને તમારા એકાઉન્ટમાંથી પૈસા કપાયા છે કે નહીં તે તપાસો. જરૂર પડે તો ટ્રાન્ઝેક્શન ID સાચવીને અધિકૃત UPI/બેંક ચેનલ દ્વારા ફરિયાદ કરો.`,
  UPI_PENDING:`જો UPI પેમેન્ટ પેન્ડિંગ હોય, તો તરત ફરીથી પેમેન્ટ કરશો નહીં. ટ્રાન્ઝેક્શનની સ્થિતિ તપાસો અને સ્થિતિ સ્પષ્ટ થયા પછી લાભાર્થીની વિગતો ચકાસો.`,
  CREDIT_CARD_DOCUMENTS:`ક્રેડિટ કાર્ડ મેળવવા માટે તમારે ઓળખ પુરાવો (PAN કાર્ડ, આધાર કાર્ડ), વર્તમાન સરનામાનો પુરાવો અને આવકનો પુરાવો (જેમ કે છેલ્લા 3 મહિનાની પગાર સ્લિપ, બેંક સ્ટેટમેન્ટ અથવા નવીનતમ ITR) જરૂરી રહેશે.`,
  LOAN_DOCUMENTS:`લોન માટે અરજી કરતી વખતે સામાન્ય રીતે ઓળખ પુરાવો (આધાર, PAN), સરનામાનો પુરાવો, છેલ્લા 6 મહિનાના બેંક સ્ટેટમેન્ટ અને આવકનો પુરાવો (જેમ કે પગાર સ્લિપ, Form 16 અથવા ITR) જરૂરી હોય છે. ચોક્કસ દસ્તાવેજોની યાદી લોનના પ્રકાર પ્રમાણે બદલાઈ શકે છે.`,

  UPI_NOT_RECEIVED:`જો તમારા એકાઉન્ટમાંથી પૈસા કપાઈ ગયા હોય પરંતુ પ્રાપ્તકર્તાને પૈસા મળ્યા ન હોય, તો ટ્રાન્ઝેક્શન ID સાચવો અને અધિકૃત UPI એપમાં dispute/complaint વિકલ્પનો ઉપયોગ કરો.`,
  ATM_CASH_NOT_RECEIVED:`જો ATMમાંથી રોકડ ન મળી હોય પરંતુ તમારા એકાઉન્ટમાંથી પૈસા કપાઈ ગયા હોય, તો ટ્રાન્ઝેક્શન ID/રસીદ સાચવો અને બેંકમાં ATM dispute નોંધાવો.`,
  CARD_BLOCK:`જો તમારું ડેબિટ કાર્ડ ખોવાઈ ગયું હોય અથવા ચોરી થયું હોય, તો અધિકૃત બેંક ચેનલ દ્વારા તેને તરત block/hotlist કરો અને replacement માટે વિનંતી કરો.`,
  PIN:`જો તમે PIN ભૂલી ગયા હો, તો અધિકૃત ATM/મોબાઇલ/ઇન્ટરનેટ બેન્કિંગની reset પ્રક્રિયાનો ઉપયોગ કરો. તમારો PIN ક્યારેય કોઈની સાથે શેર કરશો નહીં.`,
  KYC:`KYC પૂર્ણ અથવા અપડેટ કરવા માટે તમારા માન્ય ઓળખ અને સરનામાના પુરાવા સાથે નજીકની SBI શાખાની મુલાકાત લો. સુરક્ષાના કારણોસર તમારો OTP અથવા PIN ક્યારેય કોઈની સાથે શેર કરશો નહીં.`,

  NOMINEE:`Nominee ઉમેરવા અથવા બદલવા માટે બેંકની અધિકૃત પ્રક્રિયા અથવા શાખાનો ઉપયોગ કરો.`,
  CHEQUE:`ચેકબુક માટે અધિકૃત બેન્કિંગ ચેનલ દ્વારા વિનંતી કરી શકો છો. ચેક પર ક્યારેય OTP, PIN અથવા લૉગિન વિગતો લખશો નહીં.`,
  CASH_DEPOSIT:`રોકડ જમા કરવા માટે અધિકૃત શાખાના કાઉન્ટર અથવા cash-deposit machineનો ઉપયોગ કરો અને રસીદ સાચવી રાખો.`,
  CASH_WITHDRAWAL:`તમે ATM અથવા શાખામાંથી રોકડ ઉપાડી શકો છો. તમારો PIN ક્યારેય શેર કરશો નહીં અને ટ્રાન્ઝેક્શનની રસીદ સાચવી રાખો.`,
  CARD_LIMIT:`ડેબિટ કાર્ડ અને ATMની મર્યાદા કાર્ડ/એકાઉન્ટના પ્રકાર પર આધારિત હોય છે. તમારી અધિકૃત કાર્ડ limit તપાસો; પ્રોટોટાઇપ કોઈ એક સર્વમાન્ય limit માનતું નથી.`,
  TRANSFER_LIMIT:`UPI અને fund-transferની limits બેંક, એકાઉન્ટ અને payment method પ્રમાણે બદલાઈ શકે છે. પૈસા ટ્રાન્સફર કરતા પહેલાં તમારી અધિકૃત એપમાં વર્તમાન limit તપાસો.`,
  CHARGES:`બેંકના charges સેવા અને એકાઉન્ટના પ્રકાર પર આધારિત હોય છે. કોઈપણ fee amount પર આધાર રાખતા પહેલાં વર્તમાન અધિકૃત schedule તપાસો.`,
  INTEREST:`Savings અને FDના interest rates પ્રોડક્ટ પર આધારિત હોય છે અને બદલાઈ શકે છે. નિર્ણય લેતા પહેલાં વર્તમાન અધિકૃત rate તપાસો.`,
  FD:`Fixed Depositમાં પસંદ કરેલી મુદત માટે પૈસા જમા રાખવામાં આવે છે અને તેના પર વ્યાજ મળે છે. Rates અને premature-withdrawalના નિયમો પ્રોડક્ટ પ્રમાણે બદલાય છે.`,
  LOAN:`તમે YONO એપ અથવા ઇન્ટરનેટ બેન્કિંગ દ્વારા Home Loan, Personal Loan, Car Loan અથવા Education Loan માટે ઑનલાઇન અરજી કરી શકો છો. પાત્રતા અને જરૂરી દસ્તાવેજોની માહિતી માટે નજીકની શાખાની મુલાકાત લો.`,

  LOAN_EMI:`તમારો EMI અને due date તમારા loan account પર આધારિત છે. આ ડેમો ચોક્કસ EMIનું અનુમાન કરતું નથી; અધિકૃત loan statement/appમાં તપાસો.`,
  MOBILE_BANKING:`મોબાઇલ/નેટ બેન્કિંગ માટે માત્ર અધિકૃત બેંક એપ અથવા વેબસાઇટનો ઉપયોગ કરો. અજાણી લિંક પર login details દાખલ કરશો નહીં.`,
  PASSWORD:`જો તમે password ભૂલી ગયા હો, તો અધિકૃત password-reset પ્રક્રિયાનો ઉપયોગ કરો. તમારો password, OTP, PIN અથવા CVV ક્યારેય શેર કરશો નહીં.`,
  FRAUD:`કોઈ અનધિકૃત ટ્રાન્ઝેક્શન જણાય તો અસરગ્રસ્ત કાર્ડ/એકાઉન્ટને તરત સુરક્ષિત કરો, અધિકૃત બેંક ચેનલ દ્વારા તેની જાણ કરો અને ટ્રાન્ઝેક્શનની વિગતો સાચવી રાખો. OTP અથવા PIN ક્યારેય શેર કરશો નહીં.`,
  COMPLAINT:`ફરિયાદ નોંધાવવા માટે અધિકૃત બેંકનું grievance/customer-care channel અથવા શાખાનો ઉપયોગ કરો. Complaint/reference number સાચવી રાખો.`,
  ACCOUNT_STATUS:`ડેમો એકાઉન્ટનો status Active છે. તમારા વાસ્તવિક એકાઉન્ટનો status અધિકૃત બેન્કિંગ ચેનલ દ્વારા તપાસો.`,
  BANK_DETAILS:`આ પ્રોટોટાઇપમાં એકાઉન્ટ, પેમેન્ટ, કાર્ડ, KYC, શાખા અને ગ્રાહક સુરક્ષા સંબંધિત SBI voice-banking use cases દર્શાવવામાં આવ્યા છે.`,
  HELP:`તમે balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud અને complaint વિશે પ્રશ્નો પૂછી શકો છો.`,
  UNKNOWN_INTENT:`હું તમારો પ્રશ્ન સંપૂર્ણપણે સમજી શક્યો નથી. સરળ શબ્દોમાં ફરીથી પૂછવાનો પ્રયાસ કરો, જેમ કે “મારું balance કેટલું છે?”, “મારું UPI payment pending છે”, “મારું card ખોવાઈ ગયું છે”, અથવા “નજીકનું ATM ક્યાં છે?”`
},
  kn: {
  CHECK_BALANCE:`ನಿಮ್ಮ ಡೆಮೊ ಉಳಿತಾಯ ಖಾತೆಯ ಲಭ್ಯವಿರುವ ಬ್ಯಾಲೆನ್ಸ್ ₹12,500 ಆಗಿದೆ. ಇದು ಪ್ರೋಟೋಟೈಪ್‌ಗಾಗಿ ಬಳಸಲಾಗುತ್ತಿರುವ ಮಾಕ್ ಡೇಟಾ.`,
  CREDIT_CARD_APPLICATION:`ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್‌ಗಾಗಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು YONO ಆಪ್ ಅಥವಾ ಇಂಟರ್ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್ ಮೂಲಕ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು. ಪರ್ಯಾಯವಾಗಿ, ನಿಮ್ಮ ಆದಾಯ ಮತ್ತು ಗುರುತಿನ ದಾಖಲೆಗಳೊಂದಿಗೆ ಹತ್ತಿರದ ಶಾಖೆಗೆ ಭೇಟಿ ನೀಡಬಹುದು.`,
  DEBIT_CARD_APPLICATION:`ಹೊಸ ಡೆಬಿಟ್ ಕಾರ್ಡ್‌ಗಾಗಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು YONO ಆಪ್ ಅಥವಾ ಇಂಟರ್ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್‌ಗೆ ಲಾಗಿನ್ ಮಾಡಿ 'Card Services' ಗೆ ಹೋಗಿ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಬಹುದು. ನಿಮ್ಮ ಹೋಮ್ ಬ್ರಾಂಚ್‌ಗೆ ಭೇಟಿ ನೀಡಿ ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿಯೂ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು.`,

  ACCOUNT_NUMBER:`ನಿಮ್ಮ ಡೆಮೊ ಖಾತೆ ಸಂಖ್ಯೆಯ ಕೊನೆಯ ನಾಲ್ಕು ಅಂಕೆಗಳು 1234. ಭದ್ರತಾ ಕಾರಣಗಳಿಗಾಗಿ ಸಂಪೂರ್ಣ ಖಾತೆ ಸಂಖ್ಯೆಯನ್ನು ಹೇಳಲಾಗುವುದಿಲ್ಲ.`,
  MINI_STATEMENT:`ಇತ್ತೀಚಿನ ವಹಿವಾಟುಗಳು: ಆಗಸ್ಟ್ 14ರಂದು ₹5,000 ನಗದು ಠೇವಣಿ, ಆಗಸ್ಟ್ 12ರಂದು ₹500 UPI ಪಾವತಿ ಮತ್ತು ಆಗಸ್ಟ್ 10ರಂದು ₹2,000 ATM ಹಣ ತೆಗೆಯುವಿಕೆ.`,
  BANK_TIMINGS:`ಈ ಡೆಮೊಗಾಗಿ ಶಾಖೆಯ ಸಮಯ ಬೆಳಿಗ್ಗೆ 10ರಿಂದ ಸಂಜೆ 4ರವರೆಗೆ. ರಜಾದಿನಗಳಲ್ಲಿ ಸಮಯ ಬದಲಾಗಬಹುದು.`,
  NEARBY_BRANCH:`ಈ ಪ್ರೋಟೋಟೈಪ್ ಡೆಮೊದಲ್ಲಿ ನಿಮ್ಮ ಹತ್ತಿರದ ಶಾಖೆಯನ್ನು ಸಿವಿಲ್ ಲೈನ್ಸ್, ಪ್ರಯಾಗರಾಜ್ ಎಂದು ತೋರಿಸಲಾಗಿದೆ. ನೈಜ-ಸಮಯದ ದೂರ ಮತ್ತು ಲೈವ್ ಟ್ರ್ಯಾಕಿಂಗ್‌ಗಾಗಿ ಮ್ಯಾಪ್ API ಮತ್ತು ಸ್ಥಳದ ಅನುಮತಿಯನ್ನು ಸೇರಿಸಬೇಕಾಗುತ್ತದೆ.`,

  DEBIT_CARD_DOCUMENTS:`ಸಾಮಾನ್ಯವಾಗಿ, ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಖಾತೆಯ KYC ಸಂಪೂರ್ಣವಾಗಿ ಅಪ್‌ಡೇಟ್ ಆಗಿದ್ದರೆ ಡೆಬಿಟ್ ಕಾರ್ಡ್‌ಗಾಗಿ ಪ್ರತ್ಯೇಕ ದಾಖಲೆಗಳ ಅಗತ್ಯವಿರುವುದಿಲ್ಲ. ಹೊಸ ಖಾತೆಗಾಗಿ ಸಾಮಾನ್ಯ ಗುರುತಿನ ದಾಖಲೆ (ಆಧಾರ್, PAN) ಮತ್ತು ವಿಳಾಸದ ಪುರಾವೆ ಸಾಕಾಗುತ್ತದೆ.`,
  KYC_DOCUMENTS:`KYC ಪೂರ್ಣಗೊಳಿಸಲು ಮಾನ್ಯ ಗುರುತಿನ ದಾಖಲೆ (ಉದಾಹರಣೆಗೆ ಆಧಾರ್ ಕಾರ್ಡ್, PAN ಕಾರ್ಡ್, ಮತದಾರರ ID ಅಥವಾ ಪಾಸ್‌ಪೋರ್ಟ್) ಮತ್ತು ಪ್ರಸ್ತುತ ವಿಳಾಸದ ಪುರಾವೆ ಅಗತ್ಯವಿದೆ. ದಯವಿಟ್ಟು ಈ ಮೂಲ ದಾಖಲೆಗಳು ಮತ್ತು ಅವುಗಳ ಪ್ರತಿಗಳೊಂದಿಗೆ ಹತ್ತಿರದ ಶಾಖೆಗೆ ಭೇಟಿ ನೀಡಿ.`,

  ATM:`ಈ ಡೆಮೊದಲ್ಲಿ ಸಿವಿಲ್ ಲೈನ್ಸ್, ಪ್ರಯಾಗರಾಜ್‌ನ SBI ATM ಅನ್ನು ತೋರಿಸಲಾಗಿದೆ. ನೈಜ ATM ಹುಡುಕಲು ಸ್ಥಳದ ಅನುಮತಿ ಅಗತ್ಯವಿದೆ.`,
  IFSC:`ಪ್ರೋಟೋಟೈಪ್‌ನಲ್ಲಿ ಡೆಮೊ IFSC SBIN0000000 ಅನ್ನು ಬಳಸಲಾಗಿದೆ. ನೈಜ ವರ್ಗಾವಣೆಗೆ ಯಾವಾಗಲೂ ನಿಮ್ಮ ಶಾಖೆಯ ಅಧಿಕೃತ IFSC ಬಳಸಿ.`,
  ACCOUNT_TYPE:`ಈ ಪ್ರೋಟೋಟೈಪ್‌ನಲ್ಲಿ ಡೆಮೊ ಉಳಿತಾಯ ಖಾತೆಯನ್ನು ಬಳಸಲಾಗಿದೆ.`,
  ACCOUNT_OPENING:`ಹೊಸ ಖಾತೆ ತೆರೆಯಲು ಮಾನ್ಯ ಗುರುತಿನ ದಾಖಲೆ (ಉದಾಹರಣೆಗೆ ಆಧಾರ್ ಕಾರ್ಡ್, PAN ಅಥವಾ ಪಾಸ್‌ಪೋರ್ಟ್) ಮತ್ತು ಪ್ರಸ್ತುತ ವಿಳಾಸದ ಪುರಾವೆ ಅಗತ್ಯವಿದೆ. ದಯವಿಟ್ಟು ಮೂಲ ದಾಖಲೆಗಳೊಂದಿಗೆ ಹತ್ತಿರದ ಶಾಖೆಗೆ ಭೇಟಿ ನೀಡಿ.`,
  HOLIDAY_BANK:`SBI ಬ್ಯಾಂಕ್ ಶಾಖೆಗಳು ಎಲ್ಲಾ ಭಾನುವಾರಗಳು ಮತ್ತು ಪ್ರತಿ ತಿಂಗಳ ಎರಡನೇ ಹಾಗೂ ನಾಲ್ಕನೇ ಶನಿವಾರದಂದು ಮುಚ್ಚಿರುತ್ತವೆ. ಸಾರ್ವಜನಿಕ, ರಾಷ್ಟ್ರೀಯ ಮತ್ತು ಪ್ರಾದೇಶಿಕ ರಜಾದಿನಗಳ ಸಂಪೂರ್ಣ ಪಟ್ಟಿಗಾಗಿ SBIಯ ಅಧಿಕೃತ 'Holiday Calendar' ಪರಿಶೀಲಿಸಿ, ಏಕೆಂದರೆ ಹಬ್ಬಗಳ ದಿನಾಂಕಗಳು ರಾಜ್ಯದಿಂದ ರಾಜ್ಯಕ್ಕೆ ಬದಲಾಗಬಹುದು.`,

  MAX_BALANCE:`ಎಲ್ಲಾ SBI ಖಾತೆಗಳಿಗೆ ಒಂದೇ ರೀತಿಯ ಗರಿಷ್ಠ ಬ್ಯಾಲೆನ್ಸ್ ಇರುವುದಿಲ್ಲ. ಇದು ಖಾತೆಯ ಪ್ರಕಾರ ಮತ್ತು ಅದರ ನಿಯಮಗಳನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ. ವಾಯ್ಸ್ ಅಸಿಸ್ಟೆಂಟ್ ನೀಡುವ ಯಾವುದೇ ನಿಗದಿತ ಮೊತ್ತವನ್ನು ಅವಲಂಬಿಸಬೇಡಿ.`,
  MINIMUM_BALANCE:`ಕನಿಷ್ಠ ಬ್ಯಾಲೆನ್ಸ್ ನಿಯಮಗಳು ಖಾತೆಯ ಪ್ರಕಾರವನ್ನು ಅವಲಂಬಿಸಿ ಬದಲಾಗುತ್ತವೆ. ನಿಮ್ಮ ನಿರ್ದಿಷ್ಟ ಉಳಿತಾಯ ಉತ್ಪನ್ನದ ಅಧಿಕೃತ ನಿಯಮಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.`,
  UPI_FAILED:`UPI ಪಾವತಿ ವಿಫಲವಾದರೆ, ಮೊದಲು ವಹಿವಾಟಿನ ಸ್ಥಿತಿ ಮತ್ತು ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಕಡಿತಗೊಂಡಿದೆಯೇ ಎಂಬುದನ್ನು ಪರಿಶೀಲಿಸಿ. ಅಗತ್ಯವಿದ್ದರೆ ವಹಿವಾಟಿನ ID ಉಳಿಸಿಕೊಂಡು ಅಧಿಕೃತ UPI/ಬ್ಯಾಂಕ್ ಚಾನೆಲ್ ಮೂಲಕ ದೂರು ಸಲ್ಲಿಸಿ.`,
  UPI_PENDING:`UPI ಪಾವತಿ ಬಾಕಿ ಇದ್ದರೆ ತಕ್ಷಣ ಮತ್ತೆ ಪಾವತಿ ಮಾಡಬೇಡಿ. ವಹಿವಾಟಿನ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸ್ಥಿತಿ ಸ್ಪಷ್ಟವಾದ ನಂತರ ಫಲಾನುಭವಿಯ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.`,
  CREDIT_CARD_DOCUMENTS:`ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಪಡೆಯಲು ಗುರುತಿನ ದಾಖಲೆ (PAN ಕಾರ್ಡ್, ಆಧಾರ್ ಕಾರ್ಡ್), ಪ್ರಸ್ತುತ ವಿಳಾಸದ ಪುರಾವೆ ಮತ್ತು ಆದಾಯದ ಪುರಾವೆ (ಉದಾಹರಣೆಗೆ ಕಳೆದ 3 ತಿಂಗಳ ವೇತನ ಚೀಟಿಗಳು, ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಅಥವಾ ಇತ್ತೀಚಿನ ITR) ಅಗತ್ಯವಿರುತ್ತದೆ.`,
  LOAN_DOCUMENTS:`ಸಾಲಕ್ಕಾಗಿ ಅರ್ಜಿ ಸಲ್ಲಿಸುವಾಗ ಸಾಮಾನ್ಯವಾಗಿ ಗುರುತಿನ ದಾಖಲೆ (ಆಧಾರ್, PAN), ವಿಳಾಸದ ಪುರಾವೆ, ಕಳೆದ 6 ತಿಂಗಳ ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಮತ್ತು ಆದಾಯದ ಪುರಾವೆ (ಉದಾಹರಣೆಗೆ ವೇತನ ಚೀಟಿಗಳು, Form 16 ಅಥವಾ ITR) ಅಗತ್ಯವಿರುತ್ತದೆ. ನಿಖರವಾದ ದಾಖಲೆಗಳ ಪಟ್ಟಿ ಸಾಲದ ಪ್ರಕಾರವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.`,

  UPI_NOT_RECEIVED:`ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಕಡಿತಗೊಂಡಿದ್ದರೂ ಸ್ವೀಕರಿಸುವವರಿಗೆ ಹಣ ತಲುಪದಿದ್ದರೆ, ವಹಿವಾಟಿನ ID ಉಳಿಸಿ ಮತ್ತು ಅಧಿಕೃತ UPI ಆಪ್‌ನ dispute/complaint ಆಯ್ಕೆಯನ್ನು ಬಳಸಿ.`,
  ATM_CASH_NOT_RECEIVED:`ATM ಹಣ ನೀಡದಿದ್ದರೂ ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಕಡಿತಗೊಂಡಿದ್ದರೆ, ವಹಿವಾಟಿನ ID/ರಸೀದಿಯನ್ನು ಉಳಿಸಿ ಮತ್ತು ಬ್ಯಾಂಕ್‌ನಲ್ಲಿ ATM dispute ದಾಖಲಿಸಿ.`,
  CARD_BLOCK:`ನಿಮ್ಮ ಡೆಬಿಟ್ ಕಾರ್ಡ್ ಕಳೆದುಹೋದರೆ ಅಥವಾ ಕಳುವಾದರೆ, ಅಧಿಕೃತ ಬ್ಯಾಂಕ್ ಚಾನೆಲ್ ಮೂಲಕ ತಕ್ಷಣ ಅದನ್ನು block/hotlist ಮಾಡಿ ಮತ್ತು replacementಗಾಗಿ ವಿನಂತಿಸಿ.`,
  PIN:`ನಿಮ್ಮ PIN ಮರೆತಿದ್ದರೆ ಅಧಿಕೃತ ATM/ಮೊಬೈಲ್/ಇಂಟರ್ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್ reset ಪ್ರಕ್ರಿಯೆಯನ್ನು ಬಳಸಿ. ನಿಮ್ಮ PIN ಅನ್ನು ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`,
  KYC:`KYC ಪೂರ್ಣಗೊಳಿಸಲು ಅಥವಾ ಅಪ್‌ಡೇಟ್ ಮಾಡಲು ನಿಮ್ಮ ಮಾನ್ಯ ಗುರುತಿನ ಮತ್ತು ವಿಳಾಸದ ಪುರಾವೆಗಳೊಂದಿಗೆ ಹತ್ತಿರದ SBI ಶಾಖೆಗೆ ಭೇಟಿ ನೀಡಿ. ಭದ್ರತಾ ಕಾರಣಗಳಿಗಾಗಿ ನಿಮ್ಮ OTP ಅಥವಾ PIN ಅನ್ನು ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`,

  NOMINEE:`Nominee ಸೇರಿಸಲು ಅಥವಾ ಬದಲಾಯಿಸಲು ಬ್ಯಾಂಕ್‌ನ ಅಧಿಕೃತ ಪ್ರಕ್ರಿಯೆ ಅಥವಾ ಶಾಖೆಯನ್ನು ಬಳಸಿ.`,
  CHEQUE:`ಚೆಕ್‌ಬುಕ್‌ಗಾಗಿ ಅಧಿಕೃತ ಬ್ಯಾಂಕಿಂಗ್ ಚಾನೆಲ್ ಮೂಲಕ ವಿನಂತಿಸಬಹುದು. ಚೆಕ್ ಮೇಲೆ ಎಂದಿಗೂ OTP, PIN ಅಥವಾ ಲಾಗಿನ್ ವಿವರಗಳನ್ನು ಬರೆಯಬೇಡಿ.`,
  CASH_DEPOSIT:`ನಗದು ಠೇವಣಿ ಮಾಡಲು ಅಧಿಕೃತ ಶಾಖೆಯ ಕೌಂಟರ್ ಅಥವಾ cash-deposit machine ಬಳಸಿ ಮತ್ತು ರಸೀದಿಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳಿ.`,
  CASH_WITHDRAWAL:`ನೀವು ATM ಅಥವಾ ಶಾಖೆಯಿಂದ ನಗದು ತೆಗೆಯಬಹುದು. ನಿಮ್ಮ PIN ಅನ್ನು ಎಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ ಮತ್ತು ವಹಿವಾಟಿನ ರಸೀದಿಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳಿ.`,
  CARD_LIMIT:`ಡೆಬಿಟ್ ಕಾರ್ಡ್ ಮತ್ತು ATM ಮಿತಿಗಳು ಕಾರ್ಡ್/ಖಾತೆಯ ಪ್ರಕಾರವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತವೆ. ನಿಮ್ಮ ಅಧಿಕೃತ ಕಾರ್ಡ್ limit ಪರಿಶೀಲಿಸಿ; ಪ್ರೋಟೋಟೈಪ್ ಯಾವುದೇ ಒಂದು ಸಾಮಾನ್ಯ limit ಅನ್ನು ಊಹಿಸುವುದಿಲ್ಲ.`,
  TRANSFER_LIMIT:`UPI ಮತ್ತು fund-transfer limits ಬ್ಯಾಂಕ್, ಖಾತೆ ಮತ್ತು payment method ಪ್ರಕಾರ ಬದಲಾಗಬಹುದು. ಹಣ ವರ್ಗಾವಣೆ ಮಾಡುವ ಮೊದಲು ನಿಮ್ಮ ಅಧಿಕೃತ ಆಪ್‌ನಲ್ಲಿ ಪ್ರಸ್ತುತ limit ಪರಿಶೀಲಿಸಿ.`,
  CHARGES:`ಬ್ಯಾಂಕ್ charges ಸೇವೆ ಮತ್ತು ಖಾತೆಯ ಪ್ರಕಾರವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತವೆ. ಯಾವುದೇ fee amount ಅನ್ನು ಅವಲಂಬಿಸುವ ಮೊದಲು ಪ್ರಸ್ತುತ ಅಧಿಕೃತ schedule ಪರಿಶೀಲಿಸಿ.`,
  INTEREST:`Savings ಮತ್ತು FD interest rates ಉತ್ಪನ್ನವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತವೆ ಮತ್ತು ಬದಲಾಗಬಹುದು. ನಿರ್ಧಾರ ತೆಗೆದುಕೊಳ್ಳುವ ಮೊದಲು ಪ್ರಸ್ತುತ ಅಧಿಕೃತ rate ಪರಿಶೀಲಿಸಿ.`,
  FD:`Fixed Depositನಲ್ಲಿ ಆಯ್ಕೆ ಮಾಡಿದ ಅವಧಿಗೆ ಹಣವನ್ನು ಠೇವಣಿಯಾಗಿ ಇಡಲಾಗುತ್ತದೆ ಮತ್ತು ಅದರ ಮೇಲೆ ಬಡ್ಡಿ ಸಿಗುತ್ತದೆ. Rates ಮತ್ತು premature-withdrawal ನಿಯಮಗಳು ಉತ್ಪನ್ನದ ಪ್ರಕಾರ ಬದಲಾಗುತ್ತವೆ.`,
  LOAN:`ನೀವು YONO ಆಪ್ ಅಥವಾ ಇಂಟರ್ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್ ಮೂಲಕ Home Loan, Personal Loan, Car Loan ಅಥವಾ Education Loanಗಾಗಿ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು. ಅರ್ಹತೆ ಮತ್ತು ಅಗತ್ಯ ದಾಖಲೆಗಳ ಬಗ್ಗೆ ತಿಳಿಯಲು ಹತ್ತಿರದ ಶಾಖೆಗೆ ಭೇಟಿ ನೀಡಿ.`,

  LOAN_EMI:`ನಿಮ್ಮ EMI ಮತ್ತು due date ನಿಮ್ಮ loan account ಅನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ. ಈ ಡೆಮೊ ನಿಖರವಾದ EMIಯನ್ನು ಊಹಿಸುವುದಿಲ್ಲ; ಅಧಿಕೃತ loan statement/appನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.`,
  MOBILE_BANKING:`ಮೊಬೈಲ್/ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್‌ಗಾಗಿ ಅಧಿಕೃತ ಬ್ಯಾಂಕ್ ಆಪ್ ಅಥವಾ ವೆಬ್‌ಸೈಟ್ ಮಾತ್ರ ಬಳಸಿ. ಅಪರಿಚಿತ ಲಿಂಕ್‌ಗಳಲ್ಲಿ login details ನಮೂದಿಸಬೇಡಿ.`,
  PASSWORD:`ನಿಮ್ಮ password ಮರೆತಿದ್ದರೆ ಅಧಿಕೃತ password-reset ಪ್ರಕ್ರಿಯೆಯನ್ನು ಬಳಸಿ. ನಿಮ್ಮ password, OTP, PIN ಅಥವಾ CVV ಅನ್ನು ಎಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`,
  FRAUD:`ಯಾವುದೇ ಅನಧಿಕೃತ ವಹಿವಾಟು ಕಂಡುಬಂದರೆ, ಸಂಬಂಧಿತ ಕಾರ್ಡ್/ಖಾತೆಯನ್ನು ತಕ್ಷಣ ಸುರಕ್ಷಿತಗೊಳಿಸಿ, ಅಧಿಕೃತ ಬ್ಯಾಂಕ್ ಚಾನೆಲ್ ಮೂಲಕ ವರದಿ ಮಾಡಿ ಮತ್ತು ವಹಿವಾಟಿನ ವಿವರಗಳನ್ನು ಉಳಿಸಿಕೊಳ್ಳಿ. OTP ಅಥವಾ PIN ಅನ್ನು ಎಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`,
  COMPLAINT:`ದೂರು ದಾಖಲಿಸಲು ಅಧಿಕೃತ ಬ್ಯಾಂಕ್‌ನ grievance/customer-care channel ಅಥವಾ ಶಾಖೆಯನ್ನು ಬಳಸಿ. Complaint/reference number ಅನ್ನು ಉಳಿಸಿಕೊಳ್ಳಿ.`,
  ACCOUNT_STATUS:`ಡೆಮೊ ಖಾತೆಯ status Active ಆಗಿದೆ. ನಿಮ್ಮ ನಿಜವಾದ ಖಾತೆಯ status ಅನ್ನು ಅಧಿಕೃತ ಬ್ಯಾಂಕಿಂಗ್ ಚಾನೆಲ್ ಮೂಲಕ ಪರಿಶೀಲಿಸಿ.`,
  BANK_DETAILS:`ಈ ಪ್ರೋಟೋಟೈಪ್‌ನಲ್ಲಿ ಖಾತೆಗಳು, ಪಾವತಿಗಳು, ಕಾರ್ಡ್‌ಗಳು, KYC, ಶಾಖೆಗಳು ಮತ್ತು ಗ್ರಾಹಕರ ಸುರಕ್ಷತೆಗೆ ಸಂಬಂಧಿಸಿದ SBI voice-banking use cases ಅನ್ನು ಪ್ರದರ್ಶಿಸಲಾಗಿದೆ.`,
  HELP:`ನೀವು balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud ಮತ್ತು complaint ಕುರಿತು ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳಬಹುದು.`,
  UNKNOWN_INTENT:`ನನಗೆ ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಸಂಪೂರ್ಣವಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಸರಳ ಪದಗಳಲ್ಲಿ ಮತ್ತೆ ಕೇಳಲು ಪ್ರಯತ್ನಿಸಿ, ಉದಾಹರಣೆಗೆ “ನನ್ನ balance ಎಷ್ಟು?”, “ನನ್ನ UPI payment pending ಇದೆ”, “ನನ್ನ card ಕಳೆದುಹೋಗಿದೆ” ಅಥವಾ “ಹತ್ತಿರದ ATM ಎಲ್ಲಿದೆ?”`
},
  ks: {
  CHECK_BALANCE:`تُہٕنٛد ڈیمو سیونگس اکاؤنٹَس منز دستیاب بیلنس ₹12,500 چھُ۔ یہِ پروٹوٹایپ خاطرٕ استعمال گژھان مَک ڈیٹا چھُ۔`,
  CREDIT_CARD_APPLICATION:`کریڈٹ کارڈس خاطرٕ درخواست دِنہٕ خٲطرٕ تُہٕ YONO ایپ یا انٹرنیٹ بینکنگ ذٔریعہٕ آن لائن درخواست دِتھ ہیکیو۔ متبادل طور، تُہٕ پنُن آمدنی تہٕ شناختی ثبوت نِژدیک برانچس منز برٕتھ ہیکیو۔`,
  DEBIT_CARD_APPLICATION:`نَو ڈیبٹ کارڈس خاطرٕ درخواست دِنہٕ خٲطرٕ YONO ایپ یا انٹرنیٹ بینکنگس منز لاگ اِن کٔرتھ 'Card Services' منز گٔژھِتھ درخواست جمع کٔریو۔ تُہٕ پنٛنِ ہوم برانچس منز گٔژھِتھ آف لائن درخواست تہِ دِتھ ہیکیو۔`,

  ACCOUNT_NUMBER:`تُہٕنٛد ڈیمو اکاؤنٹ نمبرُک آخری ژور ہندٕ 1234 چھِ۔ حفاظت خاطرٕ پورٕ اکاؤنٹ نمبر نَہ کَتھ گژھِ۔`,
  MINI_STATEMENT:`حالیہ لین دین: 14 اگستس ₹5,000 نقد جمع، 12 اگستس ₹500 UPI ادائیگی، تہٕ 10 اگستس ₹2,000 ATM پیٹھ کَڈُن۔`,
  BANK_TIMINGS:`یہِ ڈیمو خاطرٕ برانچُک وقت صبح 10 بجہٕ پیٹھ شام 4 بجہٕ تام چھُ۔ چھٹی دۄہن منز وقت بدلِتھ ہیکہٕ۔`,
  NEARBY_BRANCH:`یہِ پروٹوٹایپ ڈیمو منز تُہٕنٛد نِژدیک برانچ سول لاینز، پریاگراج چھُ دِژھان۔ اصلی وقتُک فاصلهٕ تہٕ لائیو ٹریکنگ خاطرٕ میپ API تہٕ لوکیشن اجازت شامل کٔرُن پَزِ۔`,

  DEBIT_CARD_DOCUMENTS:`عام طور، اگر تُہٕنٛد بینک اکاؤنٹ مکمل KYC اپڈیٹ چھُ، تیلہٕ ڈیبٹ کارڈ خاطرٕ الگ دستاویزاتنٛ ہند ضرورت نَہ چھُ۔ نَو اکاؤنٹس خاطرٕ عام شناختی ثبوت، یعنې آدھار یا PAN، تہٕ پتہٕ ثبوت کافی چھُ۔`,
  KYC_DOCUMENTS:`KYC مکمل کٔرنس خاطرٕ تُہٕنٛدِ ضرورت چھُ معتبر شناختی ثبوت، مثال طور آدھار کارڈ، PAN کارڈ، ووٹر ID یا پاسپورٹ، تہٕ موجودہ پتہٕ ثبوت۔ مہربانی کٔرتھ یہِ اصل دستاویزات تہٕ تِمن ہند نقول نِژدیک برانچس منز نِیو۔`,

  ATM:`یہِ ڈیمو منز سول لاینز، پریاگراج ہنٛز SBI ATM دِژھان چھُ۔ اصلی ATM ژھۄنڈنس خاطرٕ لوکیشن اجازت ضروری چھُ۔`,
  IFSC:`پروٹوٹایپ منز ڈیمو IFSC SBIN0000000 استعمال گژھان چھُ۔ اصلی ٹرانسفر خاطرٕ ہمیشہ پنٛنِ برانچُک سرکاری IFSC استعمال کٔریو۔`,
  ACCOUNT_TYPE:`یہِ پروٹوٹایپ منز ڈیمو سیونگس اکاؤنٹ استعمال گژھان چھُ۔`,
  ACCOUNT_OPENING:`نَو اکاؤنٹ کھولنس خاطرٕ تُہٕنٛدِ ضرورت چھُ معتبر شناختی ثبوت، مثال طور آدھار کارڈ، PAN یا پاسپورٹ، تہٕ موجودہ پتہٕ ثبوت۔ مہربانی کٔرتھ اصل دستاویزات نِژدیک برانچس منز نِیو۔`,
  HOLIDAY_BANK:`SBI بینکُک برانچ تمام اتوار تہٕ ہر مہینٕچ دوٚیم تہٕ ژورٕیم شنبہٕ بند روزان چھِ۔ سرکاری، قومی تہٕ علاقائی چھٹی ہند مکمل فہرست خاطرٕ SBI ہند سرکاری 'Holiday Calendar' چیک کٔریو، کیازِ تہوارن ہند تاریخ ریاست مطابق بدلِتھ ہیکہٕ۔`,

  MAX_BALANCE:`تمام SBI اکاؤنٹن خاطرٕ اَکھ یکسان زیادہ سے زیادہ بیلنس نَہ چھُ۔ یہِ اکاؤنٹُک قسم تہٕ تِمَن ہند قواعدن پیٹھ منحصر چھُ۔ وائس اسسٹنٹ پیٹھ کُنہِ مخصوص رقمس پیٹھ بھروسہ نَہ کٔریو۔`,
  MINIMUM_BALANCE:`کم از کم بیلنسُک قاعدہٕ اکاؤنٹُک قسم مطابق بدلِتھ ہیکہٕ۔ پنٛنِ مخصوص سیونگس پروڈکٹُک سرکاری قواعد چیک کٔریو۔`,
  UPI_FAILED:`اگر UPI ادائیگی ناکام گژھِ، تہٕ پہلے لین دینُک سٹیٹس تہٕ یہِ چیک کٔریو زِ اکاؤنٹ پیٹھ پیسہٕ کَٹِتھ چھُ یا نہٕ۔ ضرورت پٲٹھۍ ٹرانزیکشن ID محفوظ کٔرتھ سرکاری UPI/بینک چینل ذٔریعہٕ شکایت کٔریو۔`,
  UPI_PENDING:`اگر UPI ادائیگی زیرِ التوا چھُ، تہٕ فوراً دوبارہ ادائیگی نَہ کٔریو۔ لین دینُک سٹیٹس چیک کٔریو تہٕ سٹیٹس واضح گژھن پَتہٕ فائدہ اٹھاون والُک تفصیل چیک کٔریو۔`,
  CREDIT_CARD_DOCUMENTS:`کریڈٹ کارڈ حٲصل کٔرنس خاطرٕ شناختی ثبوت، مثال طور PAN کارڈ یا آدھار کارڈ، موجودہ پتہٕ ثبوت تہٕ آمدنیُک ثبوت، مثال طور پچھلے 3 مہینن ہند تنخواہ سلپس، بینک اسٹیٹمنٹ یا تازٕ ITR، ضروری چھُ۔`,
  LOAN_DOCUMENTS:`لون خاطرٕ درخواست دِنہٕ وقت عام طور شناختی ثبوت، پتہٕ ثبوت، پچھلے 6 مہینن ہند بینک اسٹیٹمنٹ تہٕ آمدنیُک ثبوت، مثال طور تنخواہ سلپس، Form 16 یا ITR، ضروری گژھان چھُ۔ صحیح دستاویزات ہند فہرست لونُک قسم مطابق بدلِتھ ہیکہٕ۔`,

  UPI_NOT_RECEIVED:`اگر تُہٕنٛد اکاؤنٹ پیٹھ پیسہٕ کَٹِتھ چھُ مگر وصول کرن والَس پیسہٕ نَہ ملِتھ، تہٕ ٹرانزیکشن ID محفوظ کٔریو تہٕ سرکاری UPI ایپ منز dispute/complaint آپشن استعمال کٔریو۔`,
  ATM_CASH_NOT_RECEIVED:`اگر ATM پیٹھ نقد پیسہٕ نَہ ملِتھ مگر اکاؤنٹ پیٹھ پیسہٕ کَٹِتھ چھُ، تہٕ ٹرانزیکشن ID/رسید محفوظ کٔریو تہٕ بینکس منز ATM dispute درج کٔریو۔`,
  CARD_BLOCK:`اگر تُہٕنٛد ڈیبٹ کارڈ گم یا چوری گژھِ، تہٕ سرکاری بینک چینل ذٔریعہٕ فوراً تِہ block/hotlist کٔریو تہٕ replacement خاطرٕ درخواست دِیو۔`,
  PIN:`اگر تُہٕ PIN بھولِتھ، تہٕ سرکاری ATM/موبائل/انٹرنیٹ بینکنگ reset عمل استعمال کٔریو۔ پنُن PIN کُنہِ سٕنٛدِ ساتھ کَتھ نَہ کٔریو۔`,
  KYC:`KYC مکمل یا اپڈیٹ کٔرنس خاطرٕ پنٛنِ معتبر شناختی تہٕ پتہٕ ثبوتن نِژدیک SBI برانچس منز نِیو۔ حفاظت خاطرٕ OTP یا PIN کُنہِ سٕنٛدِ ساتھ کَتھ نَہ کٔریو۔`,

  NOMINEE:`Nominee شامل یا تبدیل کٔرنس خاطرٕ بینکُک سرکاری عمل یا برانچ استعمال کٔریو۔`,
  CHEQUE:`چیک بک خاطرٕ سرکاری بینکنگ چینل ذٔریعہٕ درخواست دِتھ ہیکیو۔ چیکس پیٹھ کَتھ OTP، PIN یا لاگ اِن تفصیل نَہ لیکھیو۔`,
  CASH_DEPOSIT:`نقد جمع کٔرنس خاطرٕ منظور شدٕ برانچ کاؤنٹر یا cash-deposit machine استعمال کٔریو تہٕ رسید محفوظ کٔریو۔`,
  CASH_WITHDRAWAL:`تُہٕ ATM یا برانچ پیٹھ نقد پیسہٕ کَڈِتھ ہیکیو۔ پنُن PIN کُنہِ سٕنٛدِ ساتھ کَتھ نَہ کٔریو تہٕ لین دینُک رسید محفوظ کٔریو۔`,
  CARD_LIMIT:`ڈیبٹ کارڈ تہٕ ATM ہند limits کارڈ/اکاؤنٹُک قسم پیٹھ منحصر چھِ۔ پنٛنِ سرکاری کارڈ limit چیک کٔریو؛ پروٹوٹایپ کُنہِ اَکھ عام limit فرض نَہ کَران۔`,
  TRANSFER_LIMIT:`UPI تہٕ fund-transfer limits بینک، اکاؤنٹ تہٕ payment method مطابق بدلِتھ ہیکن۔ پیسہٕ منتقل کٔرنس پَتہٕ پنٛنِ سرکاری ایپس منز موجودہ limit چیک کٔریو۔`,
  CHARGES:`بینک charges سروس تہٕ اکاؤنٹُک قسم پیٹھ منحصر چھِ۔ کُنہِ fee amountس پیٹھ بھروسہ کٔرنس برونٛہہ موجودہ سرکاری schedule چیک کٔریو۔`,
  INTEREST:`Savings تہٕ FD interest rates پروڈکٹ پیٹھ منحصر چھِ تہٕ بدلِتھ ہیکن۔ فیصلہٕ کٔرنس برونٛہہ موجودہ سرکاری rate چیک کٔریو۔`,
  FD:`Fixed Deposit منز منتخب مدت خاطرٕ پیسہٕ جمع روزان چھُ تہٕ تِمَس پیٹھ interest ملان چھُ۔ Rates تہٕ premature-withdrawal ہند قواعد پروڈکٹ مطابق بدلِتھ ہیکن۔`,
  LOAN:`تُہٕ YONO ایپ یا انٹرنیٹ بینکنگ ذٔریعہٕ Home Loan، Personal Loan، Car Loan یا Education Loan خاطرٕ آن لائن درخواست دِتھ ہیکیو۔ اہلیت تہٕ ضروری دستاویزات ہند معلومات خاطرٕ نِژدیک برانچس منز گٔژھِو۔`,

  LOAN_EMI:`تُہٕنٛد EMI تہٕ due date تُہٕنٛد loan account پیٹھ منحصر چھُ۔ یہِ ڈیمو صحیح EMI فرض نَہ کَران؛ سرکاری loan statement/app منز چیک کٔریو۔`,
  MOBILE_BANKING:`موبائل/نیٹ بینکنگ خاطرٕ صرف سرکاری بینک ایپ یا ویب سائٹ استعمال کٔریو۔ نامعلوم لنکس منز login details نَہ دِیو۔`,
  PASSWORD:`اگر تُہٕ password بھولِتھ، تہٕ سرکاری password-reset عمل استعمال کٔریو۔ password، OTP، PIN یا CVV کُنہِ سٕنٛدِ ساتھ کَتھ نَہ کٔریو۔`,
  FRAUD:`کُنہِ غیر مجاز لین دین نظر آسن پَتہٕ متعلقہ کارڈ/اکاؤنٹ فوراً محفوظ کٔریو، سرکاری بینک چینل ذٔریعہٕ رپورٹ کٔریو تہٕ لین دین ہند تفصیل محفوظ کٔریو۔ OTP یا PIN کُنہِ سٕنٛدِ ساتھ کَتھ نَہ کٔریو۔`,
  COMPLAINT:`شکایت درج کٔرنس خاطرٕ سرکاری بینکُک grievance/customer-care channel یا برانچ استعمال کٔریو۔ Complaint/reference number محفوظ کٔریو۔`,
  ACCOUNT_STATUS:`ڈیمو اکاؤنٹُک status Active چھُ۔ پنٛنِ اصلی اکاؤنٹُک status سرکاری بینکنگ چینل ذٔریعہٕ چیک کٔریو۔`,
  BANK_DETAILS:`یہِ پروٹوٹایپ منز اکاؤنٹس، ادائیگیاں، کارڈ، KYC، برانچ تہٕ صارف حفاظت متعلق SBI voice-banking use cases دِژاونہٕ آسن۔`,
  HELP:`تُہٕ balance، account number، mini statement، branch/ATM، IFSC، bank timings، minimum/maximum balance، UPI failed/pending، lost card، PIN، KYC، nominee، cheque، cash deposit/withdrawal، limits، charges، interest، FD، loan، EMI، mobile banking، password، fraud تہٕ complaint متعلق سوال پوچھِتھ ہیکیو۔`,
  UNKNOWN_INTENT:`مےٚ تُہٕنٛد سوال مکمل طور نَہ سمجھ آو۔ آسان لفظن منز دوبارہ پوچھنُک کوشش کٔریو، مثال طور “مےٚ balance کتھ چھُ؟”، “مےٚ UPI payment pending چھُ”، “مےٚ card گم گژھِ” یا “نِژدیک ATM کتھ چھُ؟”`
},
  brx: {
  CHECK_BALANCE:`नों डेमो सेविंग्स अकाउन्टनि थाखाय उपलब्ध बेलेन्स ₹12,500। बेयो प्रोटोटाइपनि थाखाय बाहायनाय मॉक डाटा।`,
  CREDIT_CARD_APPLICATION:`क्रेडिट कार्डनि थाखाय आबेदन होनो हायो YONO एप एबा इन्टारनेट बेंकिंनि जों अनलाइन आबेदन होनो हायो। एबा नोंथांनि आय आरो सिनायथि प्रमाण लांनानै नाजौगोनां बेंक ब्रान्चआव थांनो हायो।`,
  DEBIT_CARD_APPLICATION:`गोदान डेबिट कार्डनि थाखाय YONO एप एबा इन्टारनेट बेंकिंआव लग-इन खालामनानै 'Card Services' आव थांनानै आबेदन दानो हायो। नोंथांनि हेम ब्रान्चआव थांनानै अफलाइनआवबो आबेदन होनो हायो.`,

  ACCOUNT_NUMBER:`नों डेमो अकाउन्ट नम्बरनि जोबोद जौखौ 1234। सुरक्षा थाखाय फुरायै अकाउन्ट नम्बरखौ फोसावनाय नङा।`,
  MINI_STATEMENT:`सोलोंनाय कारोबार: 14 अगस्तआव ₹5,000 नगद जमा, 12 अगस्तआव ₹500 UPI पेमेन्ट आरो 10 अगस्तआव ₹2,000 ATM निफ्राय लानाय।`,
  BANK_TIMINGS:`बे डेमोनि थाखाय ब्रान्चनि सम सान 10 बाजिनिफ्राय बेलासे 4 बाजिफाव। हलीडे समाव सम सोलायनो हायो।`,
  NEARBY_BRANCH:`बे प्रोटोटाइप डेमोआव नोंथांनि नाजौगोनां ब्रान्च सिभिल लाइन्स, प्रयागराज होननानै दिन्थिनाय जायो। रियेल-टाइम दुरी आरो लाइभ ट्रेकिंनि थाखाय म्याप API आरो लोकेसन अनुमतिखौ जौगानाय नांगौ।`,

  DEBIT_CARD_DOCUMENTS:`साधारणाव, नोंथांनि बेंक अकाउन्टनि KYC आबुं अपडेट जादोंब्ला डेबिट कार्डनि थाखाय गुबुन कागजपत्रनि गोनांथि जायाखै। गोदान अकाउन्टनि थाखाय सिनायथि प्रमाण जेरै आधार, PAN आरो थंनाय जायगानि प्रमाण जथेस्ट।`,
  KYC_DOCUMENTS:`KYC आबुं खालामनो थाखाय मान्य सिनायथि प्रमाण जेरै आधार कार्ड, PAN कार्ड, वोटार ID एबा पासपोर्ट आरो दा थंनाय जायगानि प्रमाण नांगौ। बेफोर असल कागजपत्र आरो निफ्राय कपी लांनानै नाजौगोनां ब्रान्चआव थां।`,

  ATM:`बे डेमोआव सिभिल लाइन्स, प्रयागराजनि SBI ATM दिन्थिनाय जायो। रियेल ATM नायनो लोकेसन अनुमोदि नांगौ।`,
  IFSC:`प्रोटोटाइपआव डेमो IFSC SBIN0000000 बाहायनाय जायो। रियेल ट्रान्सफरनि थाखाय जोबोद नोंथांनि ब्रान्चनि सरकारी IFSC बाहाय।`,
  ACCOUNT_TYPE:`बे प्रोटोटाइपआव डेमो सेविंग्स अकाउन्ट बाहायनाय जायो।`,
  ACCOUNT_OPENING:`गोदान अकाउन्ट खेवनो थाखाय मान्य सिनायथि प्रमाण जेरै आधार कार्ड, PAN एबा पासपोर्ट आरो दा थंनाय जायगानि प्रमाण नांगौ। असल कागजपत्र लांनानै नाजौगोनां ब्रान्चआव थां।`,
  HOLIDAY_BANK:`SBI बेंकनि ब्रान्चफोरा गासै सनिबार नङा, गासै रविबार आरो फोरोंनाय मोनसेनि नैथाय आरो ब्रैथाय सनिबार बन्द जायो। सरकारी, राष्ट्रीय आरो आंचलिक छुट्टिनि आबुं लिस्टनि थाखाय SBIनि सरकारी 'Holiday Calendar' नाय।`,

  MAX_BALANCE:`गासै SBI अकाउन्टनि थाखाय मोनसेयै जौगानाय बेलेन्स नङा। बेयो अकाउन्टनि रोखोम आरो नियमनि सोरजिनाय। भ्वाइस असिस्टेन्टनि होनाय मोनसे फिक्स रकमनि सायाव भरोसा खालामनांगौ नङा।`,
  MINIMUM_BALANCE:`न्यूनतम बेलेन्सनि नियम अकाउन्टनि रोखोम अनुसार सोलायो। नोंथांनि नंगुबै सेविंग्स प्रोडक्टनि सरकारी नियम नाय।`,
  UPI_FAILED:`UPI पेमेन्ट फेल जाब्ला गोबांनि सिगां ट्रान्जेक्सन स्टेटस आरो अकाउन्ट निफ्राय पैसा काटा जादों नामा नाय। गोनांथि जाब्ला ट्रान्जेक्सन ID रैखा खालामनानै सरकारी UPI/बेंक चेनलजों कम्प्लेन्ट खालाम।`,
  UPI_PENDING:`UPI पेमेन्ट पेन्टिं जाब्ला फिसा पेमेन्ट खालामनो नाङा। ट्रान्जेक्सन स्टेटस नाय आरो स्टेटस साफ जाब्ला बेनेफिसियारिनि बिबुं नाय।`,
  CREDIT_CARD_DOCUMENTS:`क्रेडिट कार्ड लानो थाखाय सिनायथि प्रमाण जेरै PAN कार्ड, आधार कार्ड, थंनाय जायगानि प्रमाण आरो आयनि प्रमाण जेरै जोंबाय 3 महिनानि सेलारी स्लिप, बेंक स्टेटमेन्ट एबा गोदान ITR नांगौ।`,
  LOAN_DOCUMENTS:`लोननि थाखाय आबेदन होनाय समाव साधारणाव सिनायथि प्रमाण, थंनाय जायगानि प्रमाण, जोंबाय 6 महिनानि बेंक स्टेटमेन्ट आरो आयनि प्रमाण जेरै सेलारी स्लिप, Form 16 एबा ITR नांगौ। सटीक कागजपत्रनि लिस्ट लोननि रोखोम अनुसार सोलायनो हायो।`,

  UPI_NOT_RECEIVED:`नोंथांनि अकाउन्ट निफ्राय पैसा काटा जादों नाथाय रिसिभारआ पैसा मोनाखैब्ला ट्रान्जेक्सन ID रैखा खालाम आरो सरकारी UPI एपनि dispute/complaint अप्सन बाहाय।`,
  ATM_CASH_NOT_RECEIVED:`ATM निफ्राय पैसा मोनाखै नाथाय अकाउन्ट निफ्राय पैसा काटा जादोंब्ला ट्रान्जेक्सन ID/रिसिप्ट रैखा खालाम आरो बेंकआव ATM dispute दाजाब।`,
  CARD_BLOCK:`नोंथांनि डेबिट कार्ड हराय एबा चोरी जाब्ला सरकारी बेंक चेनलजों बेखौ गोबांनि सिगां block/hotlist खालाम आरो replacementनि थाखाय आबेदन हो।`,
  PIN:`नोंथां PIN सोलोंखां जाब्ला सरकारी ATM/मोबाइल/इन्टारनेट बेंकिंनि reset प्रोसेस बाहाय। नोंथांनि PINखौ जेबो मोनसेयाजों शेयार खालाम नाङा।`,
  KYC:`KYC आबुं एबा अपडेट खालामनो थाखाय मान्य सिनायथि आरो थंनाय जायगानि प्रमाण लांनानै नाजौगोनां SBI ब्रान्चआव थां। सुरक्षा थाखाय OTP एबा PIN जेबो मोनसेयाजों शेयार खालाम नाङा।`,

  NOMINEE:`Nominee दाजाबनो एबा सोलायनो बेंकनि सरकारी प्रोसेस एबा ब्रान्च बाहाय।`,
  CHEQUE:`चेकबुकनि थाखाय सरकारी बेंकिं चेनलजों आबेदन होनो हायो। चेकआव OTP, PIN एबा लग-इन बिबुं जेबो लिर नाङा।`,
  CASH_DEPOSIT:`नगद जमा खालामनो थाखाय सरकारी ब्रान्चनि काउन्टार एबा cash-deposit machine बाहाय आरो रिसिप्ट रैखा खालाम।`,
  CASH_WITHDRAWAL:`नों ATM एबा ब्रान्च निफ्राय नगद लानो हायो। PIN जेबो शेयार खालाम नाङा आरो ट्रान्जेक्सन रिसिप्ट रैखा खालाम।`,
  CARD_LIMIT:`डेबिट कार्ड आरो ATMनि लिमिट कार्ड/अकाउन्टनि रोखोम अनुसार सोलायो। नोंथांनि सरकारी कार्ड लिमिट नाय। प्रोटोटाइपआव मोनसेयै लिमिट धोरनाय नङा।`,
  TRANSFER_LIMIT:`UPI आरो फन्ड-ट्रान्सफारनि लिमिट बेंक, अकाउन्ट आरो पेमेन्ट मेथड अनुसार सोलायो। पैसा ट्रान्सफार खालामनो सिगां सरकारी एपआव हालियानि लिमिट नाय।`,
  CHARGES:`बेंक चार्ज सेवा आरो अकाउन्टनि रोखोमनि सायाव निर्भर खालामो। फी रकमनि सायाव भरोसा खालामनो सिगां हालियानि सरकारी शेड्युल नाय।`,
  INTEREST:`सेविंग्स आरो FDनि इन्टारेस्ट रेट प्रोडक्टनि सायाव निर्भर आरो सोलायनो हायो। सिनायथि खालामनो सिगां हालियानि सरकारी रेट नाय।`,
  FD:`Fixed Depositआव बाछायनाय समनि थाखाय पैसा जमा थायो आरो बेनि सायाव इन्टारेस्ट मोनो। रेट आरो समय सिगां पैसा लानायनि नियम प्रोडक्ट अनुसार सोलायो।`,
  LOAN:`नों YONO एप एबा इन्टारनेट बेंकिंजों Home Loan, Personal Loan, Car Loan एबा Education Loanनि थाखाय अनलाइन आबेदन होनो हायो। योग्यता आरो गोनां कागजपत्रनि बिबुंनि थाखाय नाजौगोनां ब्रान्चआव थां।`,

  LOAN_EMI:`नोंथांनि EMI आरो due date लोन अकाउन्टनि सायाव निर्भर। बे डेमोआव मोनसे सटीक EMI फिक्स खालामाखै; सरकारी loan statement/appआव नाय।`,
  MOBILE_BANKING:`मोबाइल/नेट बेंकिंनि थाखाय खालि सरकारी बेंक एप एबा वेबसाइट बाहाय। सिनायजायाखै लिंकमो लग-इन बिबुं हो नाङा।`,
  PASSWORD:`नोंथां password सोलोंखां जाब्ला सरकारी password-reset प्रोसेस बाहाय। password, OTP, PIN एबा CVV जेबो शेयार खालाम नाङा।`,
  FRAUD:`अनुमोदि नङै ट्रान्जेक्सन मोनब्ला सम्बन्धित कार्ड/अकाउन्टखौ गोबांनि सिगां सुरक्षित खालाम, सरकारी बेंक चेनलजों रिपोट खालाम आरो ट्रान्जेक्सननि बिबुं रैखा खालाम। OTP एबा PIN जेबो शेयार खालाम नाङा।`,
  COMPLAINT:`कम्प्लेन्ट दाजाबनो थाखाय सरकारी बेंकनि grievance/customer-care चेनल एबा ब्रान्च बाहाय। कम्प्लेन्ट/reference नम्बर रैखा खालाम।`,
  ACCOUNT_STATUS:`डेमो अकाउन्टनि status Active। नोंथांनि रियेल अकाउन्टनि statusखौ सरकारी बेंकिं चेनलजों नाय।`,
  BANK_DETAILS:`बे प्रोटोटाइपआव अकाउन्ट, पेमेन्ट, कार्ड, KYC, ब्रान्च आरो ग्राहक सुरक्षा सम्बन्धित SBI voice-banking use cases दिन्थिनाय जायो।`,
  HELP:`नों balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud आरो complaintनि सोमोन्दोआव सोंनो हायो।`,
  UNKNOWN_INTENT:`आं नोंथांनि सोंनायखौ आबुं बुजिनो हायाखै। सरल सोदोबजों फिसा सों, जेरै “आंनि balance सोर?”, “आंनि UPI payment pending”, “आंनि card हरायगासिनो दं” एबा “नाजौगोनां ATM सोराव?”`
},
  doi: {
  CHECK_BALANCE:`तुं'दे डेमो सेविंग्स अकाउंट च उपलब्ध बैलेंस ₹12,500 ऐ। एह् प्रोटोटाइप आस्तै इस्तेमाल कीता गेदा मॉक डेटा ऐ।`,
  CREDIT_CARD_APPLICATION:`क्रेडिट कार्ड आस्तै आवेदन करने लेई तुस YONO ऐप जां इंटरनेट बैंकिंग राहें ऑनलाइन आवेदन करी सकदे ओ। वैकल्पिक रूप कन्नै, अपनी आमदन ते पहचान दे सबूत लेइयै नेड़े दी ब्रांच च जाई सकदे ओ।`,
  DEBIT_CARD_APPLICATION:`नमां डेबिट कार्ड लेने लेई YONO ऐप जां इंटरनेट बैंकिंग च लॉग-इन करियै 'Card Services' च जाईयै अनुरोध जमा करी सकदे ओ। तुस अपनी होम ब्रांच च जाईयै ऑफलाइन बी आवेदन करी सकदे ओ।`,

  ACCOUNT_NUMBER:`तुं'दे डेमो अकाउंट नंबर दे आखरी चार अंक 1234 न। सुरक्षा दे कारणें पूरी अकाउंट संख्या नेईं दस्सी जंदी।`,
  MINI_STATEMENT:`हालिया लेन-देन: 14 अगस्त गी ₹5,000 नकद जमा, 12 अगस्त गी ₹500 UPI भुगतान ते 10 अगस्त गी ₹2,000 ATM थमां कड्डे गे।`,
  BANK_TIMINGS:`इस डेमो आस्तै ब्रांच दा समां सवेरे 10 बजे थमां संझा 4 बजे तगर ऐ। छुट्टी दे दिनें च समां बदली सकदा ऐ।`,
  NEARBY_BRANCH:`इस प्रोटोटाइप डेमो च तुं'दी नेड़े दी ब्रांच सिविल लाइन्स, प्रयागराज दस्सी गेई ऐ। असली समें दी दूरी ते लाइव ट्रैकिंग आस्तै मैप API ते लोकेशन दी इजाज़त जोड़नी पौग।`,

  DEBIT_CARD_DOCUMENTS:`आम तौर पर, जेकर तुं'दा बैंक अकाउंट पूरी चाल्ली KYC अपडेट ऐ, तां डेबिट कार्ड आस्तै बक्खरे दस्तावेजें दी लोड़ नेईं होंदी। नमां अकाउंट आस्तै आम पहचान सबूत, जियां आधार ते PAN, ते पते दा सबूत काफी ऐ।`,
  KYC_DOCUMENTS:`KYC पूरा करने आस्तै तुं'दे कोल मान्य पहचान सबूत, जियां आधार कार्ड, PAN कार्ड, वोटर ID जां पासपोर्ट, ते मौजूदा पते दा सबूत होना चाहिदा। कृपया एह् असल दस्तावेज ते उं'दे कॉपी लेइयै नेड़े दी ब्रांच च जाओ।`,

  ATM:`इस डेमो च सिविल लाइन्स, प्रयागराज दा SBI ATM दस्सेआ गेदा ऐ। असली ATM ढूंढने आस्तै लोकेशन दी इजाज़त जरूरी ऐ।`,
  IFSC:`प्रोटोटाइप च डेमो IFSC SBIN0000000 इस्तेमाल कीता गेदा ऐ। असली ट्रांसफर आस्तै हमेशा अपनी ब्रांच दा आधिकारिक IFSC इस्तेमाल करो।`,
  ACCOUNT_TYPE:`इस प्रोटोटाइप च डेमो सेविंग्स अकाउंट इस्तेमाल कीता गेदा ऐ।`,
  ACCOUNT_OPENING:`नमां अकाउंट खोलने आस्तै तुं'दे कोल मान्य पहचान सबूत, जियां आधार कार्ड, PAN जां पासपोर्ट, ते मौजूदा पते दा सबूत होना चाहिदा। कृपया असल दस्तावेज लेइयै नेड़े दी ब्रांच च जाओ।`,
  HOLIDAY_BANK:`SBI बैंक दी ब्रांचां सारे रविवारें ते हर महीने दे दूए ते चौथे शनिवार बंद रौंह्दियां न। सार्वजनिक, राष्ट्रीय ते क्षेत्रीय छुट्टियें दी पूरी सूची आस्तै SBI दा आधिकारिक 'Holiday Calendar' चेक करो, क्योंकि त्योहारें दियां तारीखां राज्य अनुसार बदली सकदियां न।`,

  MAX_BALANCE:`सारे SBI अकाउंटें आस्तै कोई इक तय अधिकतम बैलेंस नेईं होंदा। एह् अकाउंट दी किस्म ते उं'दे नियमें उप्पर निर्भर करदा ऐ। वॉइस असिस्टेंट आसेआ दस्सी गेदी कुसै तय रकम उप्पर भरोसा नेईं करो।`,
  MINIMUM_BALANCE:`घट्टो-घट्ट बैलेंस दे नियम अकाउंट दी किस्म मताबक बदली सकदे न। अपने खास सेविंग्स प्रोडक्ट दे आधिकारिक नियम चेक करो।`,
  UPI_FAILED:`जेकर UPI भुगतान फेल होई जाए, तां पैह्लें लेन-देन दा स्टेटस ते एह् चेक करो जे अकाउंट थमां पैसे कटे न जां नेईं। जरूरत पौने पर लेन-देन ID संभालियै आधिकारिक UPI/बैंक चैनल राहें शिकायत करो।`,
  UPI_PENDING:`जेकर UPI भुगतान पेंडिंग ऐ, तां तुरंत दोबारा भुगतान नेईं करो। लेन-देन दा स्टेटस चेक करो ते स्टेटस साफ होने दे बाद लाभार्थी दी जानकारी चेक करो।`,
  CREDIT_CARD_DOCUMENTS:`क्रेडिट कार्ड लेने आस्तै पहचान सबूत, जियां PAN कार्ड ते आधार कार्ड, मौजूदा पते दा सबूत ते आमदन दा सबूत, जियां पिछले 3 म्हीनें दी सेलरी स्लिप, बैंक स्टेटमेंट जां नवीनतम ITR, जरूरी होग।`,
  LOAN_DOCUMENTS:`लोन आस्तै आवेदन करदे बेल्लै आम तौर पर पहचान सबूत, पते दा सबूत, पिछले 6 म्हीनें दे बैंक स्टेटमेंट ते आमदन दा सबूत, जियां सेलरी स्लिप, Form 16 जां ITR, जरूरी होंदा ऐ। सही दस्तावेजें दी सूची लोन दी किस्म मताबक बदली सकदी ऐ।`,

  UPI_NOT_RECEIVED:`जेकर तुं'दे अकाउंट थमां पैसे कट गए न पर प्राप्तकर्ता गी पैसे नेईं मिले, तां लेन-देन ID संभालो ते आधिकारिक UPI ऐप च dispute/complaint विकल्प इस्तेमाल करो।`,
  ATM_CASH_NOT_RECEIVED:`जेकर ATM थमां पैसे नेईं निकले पर अकाउंट थमां पैसे कट गए, तां लेन-देन ID/रसीद संभालो ते बैंक च ATM dispute दर्ज करो।`,
  CARD_BLOCK:`जेकर तुं'दा डेबिट कार्ड गुम जां चोरी होई गेदा ऐ, तां आधिकारिक बैंक चैनल राहें तुरंत इस्सी block/hotlist करो ते replacement आस्तै अनुरोध करो।`,
  PIN:`जेकर तुस PIN भुल्ली गे ओ, तां आधिकारिक ATM/मोबाइल/इंटरनेट बैंकिंग reset प्रक्रिया इस्तेमाल करो। अपना PIN कदें बी कुसै कन्नै शेयर नेईं करो।`,
  KYC:`KYC पूरा जां अपडेट करने आस्तै अपने मान्य पहचान ते पते दे सबूत लेइयै नेड़े दी SBI ब्रांच च जाओ। सुरक्षा दे कारण अपना OTP जां PIN कदें बी कुसै कन्नै शेयर नेईं करो।`,

  NOMINEE:`Nominee जोड़ने जां बदलने आस्तै बैंक दी आधिकारिक प्रक्रिया जां ब्रांच दा इस्तेमाल करो।`,
  CHEQUE:`चेकबुक आस्तै आधिकारिक बैंकिंग चैनल राहें अनुरोध करी सकदे ओ। चेक उप्पर कदें बी OTP, PIN जां लॉगिन जानकारी नेईं लिखो।`,
  CASH_DEPOSIT:`नकद जमा करने आस्तै आधिकारिक ब्रांच काउंटर जां cash-deposit machine इस्तेमाल करो ते रसीद संभालियै रखो।`,
  CASH_WITHDRAWAL:`तुस ATM जां ब्रांच थमां नकद पैसे कड्डी सकदे ओ। अपना PIN कदें बी शेयर नेईं करो ते लेन-देन दी रसीद संभालियै रखो।`,
  CARD_LIMIT:`डेबिट कार्ड ते ATM दी लिमिट कार्ड/अकाउंट दी किस्म उप्पर निर्भर करदी ऐ। अपनी आधिकारिक कार्ड limit चेक करो; प्रोटोटाइप कोई इक सार्वभौमिक limit नेईं मनदा।`,
  TRANSFER_LIMIT:`UPI ते fund-transfer limits बैंक, अकाउंट ते payment method मताबक बदली सकदियां न। पैसे ट्रांसफर करने थमां पैह्लें अपनी आधिकारिक ऐप च मौजूदा limit चेक करो।`,
  CHARGES:`बैंक दे charges सेवा ते अकाउंट दी किस्म उप्पर निर्भर करदे न। कुसै fee amount उप्पर भरोसा करने थमां पैह्लें मौजूदा आधिकारिक schedule चेक करो।`,
  INTEREST:`Savings ते FD interest rates प्रोडक्ट उप्पर निर्भर करदे न ते बदली सकदे न। फैसला करने थमां पैह्लें मौजूदा आधिकारिक rate चेक करो।`,
  FD:`Fixed Deposit च चुनी गेदी अवधि आस्तै पैसे जमा रखे जंदे न ते उं'दे उप्पर ब्याज मिलदा ऐ। Rates ते premature-withdrawal दे नियम प्रोडक्ट मताबक बदली सकदे न।`,
  LOAN:`तुस YONO ऐप जां इंटरनेट बैंकिंग राहें Home Loan, Personal Loan, Car Loan जां Education Loan आस्तै ऑनलाइन आवेदन करी सकदे ओ। पात्रता ते जरूरी दस्तावेजें दी जानकारी आस्तै नेड़े दी ब्रांच च जाओ।`,

  LOAN_EMI:`तुं'दा EMI ते due date तुं'दे loan account उप्पर निर्भर करदा ऐ। एह् डेमो कोई सटीक EMI अनुमान नेईं लांदा; आधिकारिक loan statement/app च चेक करो।`,
  MOBILE_BANKING:`मोबाइल/नेट बैंकिंग आस्तै सिर्फ आधिकारिक बैंक ऐप जां वेबसाइट इस्तेमाल करो। अनजान लिंकें उप्पर login details नेईं पाओ।`,
  PASSWORD:`जेकर तुस password भुल्ली गे ओ, तां आधिकारिक password-reset प्रक्रिया इस्तेमाल करो। अपना password, OTP, PIN जां CVV कदें बी शेयर नेईं करो।`,
  FRAUD:`जे कोई अनधिकृत लेन-देन नजर आवै, तां संबंधित कार्ड/अकाउंट गी तुरंत सुरक्षित करो, आधिकारिक बैंक चैनल राहें रिपोर्ट करो ते लेन-देन दी जानकारी संभालियै रखो। OTP जां PIN कदें बी शेयर नेईं करो।`,
  COMPLAINT:`शिकायत दर्ज करने आस्तै आधिकारिक बैंक दा grievance/customer-care channel जां ब्रांच इस्तेमाल करो। Complaint/reference number संभालियै रखो।`,
  ACCOUNT_STATUS:`डेमो अकाउंट दा status Active ऐ। अपने असली अकाउंट दा status आधिकारिक बैंकिंग चैनल राहें चेक करो।`,
  BANK_DETAILS:`इस प्रोटोटाइप च अकाउंट, भुगतान, कार्ड, KYC, ब्रांच ते ग्राहक सुरक्षा कन्नै जुड़े SBI voice-banking use cases दस्से गे न।`,
  HELP:`तुस balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud ते complaint बारै सवाल पुच्छी सकदे ओ।`,
  UNKNOWN_INTENT:`मिगी तुं'दा सवाल पूरी चाल्ली समझ नेईं आया। सरल शब्दें च दोबारा पुच्छने दी कोशिश करो, जियां “मेरा balance किन्ना ऐ?”, “मेरा UPI payment pending ऐ”, “मेरा card गुम होई गेदा ऐ” जां “नेड़े दा ATM कुत्थें ऐ?”`
},
  mai: {
  CHECK_BALANCE:`अहाँक डेमो सेविंग्स अकाउंटमे उपलब्ध बैलेंस ₹12,500 अछि। ई प्रोटोटाइप लेल प्रयोग कएल गेल मॉक डेटा अछि।`,
  CREDIT_CARD_APPLICATION:`क्रेडिट कार्ड लेल आवेदन करबाक लेल अहाँ YONO ऐप अथवा इंटरनेट बैंकिंग द्वारा ऑनलाइन आवेदन क' सकैत छी। वैकल्पिक रूप सँ अपन आय आ पहचानक प्रमाणक संग नजदीकी शाखामे जा सकैत छी।`,
  DEBIT_CARD_APPLICATION:`नव डेबिट कार्ड लेल आवेदन करबाक लेल YONO ऐप अथवा इंटरनेट बैंकिंगमे लॉग-इन क' 'Card Services' मे जा क' अनुरोध जमा क' सकैत छी। अहाँ अपन होम ब्रांचमे जा क' ऑफलाइन सेहो आवेदन क' सकैत छी.`,

  ACCOUNT_NUMBER:`अहाँक डेमो अकाउंट नंबरक अंतिम चारि अंक 1234 अछि। सुरक्षाक कारण सँ पूरा अकाउंट नंबर नहि कहल जाइत अछि।`,
  MINI_STATEMENT:`हालक लेन-देन: 14 अगस्त ₹5,000 नगद जमा, 12 अगस्त ₹500 UPI भुगतान आ 10 अगस्त ₹2,000 ATM सँ निकालल गेल।`,
  BANK_TIMINGS:`ई डेमो लेल शाखाक समय सबेरे 10 बजे सँ साँझ 4 बजे धरि अछि। छुट्टीक दिन समय अलग भ' सकैत अछि।`,
  NEARBY_BRANCH:`ई प्रोटोटाइप डेमोमे अहाँक नजदीकी शाखा सिविल लाइन्स, प्रयागराज देखाओल गेल अछि। वास्तविक दूरी आ लाइव ट्रैकिंग लेल मैप API आ लोकेशन अनुमति जोड़बाक आवश्यकता अछि.`,

  DEBIT_CARD_DOCUMENTS:`सामान्यतः, जँ अहाँक बैंक अकाउंटक KYC पूरा अपडेट अछि तँ डेबिट कार्ड लेल अलग सँ दस्तावेजक आवश्यकता नहि होइत अछि। नव अकाउंट लेल सामान्य पहचान प्रमाण, जेना आधार आ PAN, आ पता प्रमाण पर्याप्त अछि।`,
  KYC_DOCUMENTS:`KYC पूरा करबाक लेल मान्य पहचान प्रमाण, जेना आधार कार्ड, PAN कार्ड, वोटर ID अथवा पासपोर्ट, आ वर्तमान पताक प्रमाण आवश्यक अछि। कृपया ई मूल दस्तावेज आ हुनकर प्रतिलिपि ल' क' नजदीकी शाखामे जाउ।`,

  ATM:`ई डेमोमे सिविल लाइन्स, प्रयागराजक SBI ATM देखाओल गेल अछि। वास्तविक ATM खोजबाक लेल लोकेशन अनुमति आवश्यक अछि।`,
  IFSC:`प्रोटोटाइपमे डेमो IFSC SBIN0000000 प्रयोग कएल गेल अछि। वास्तविक ट्रांसफर लेल सदिखन अपन शाखाक आधिकारिक IFSC प्रयोग करू।`,
  ACCOUNT_TYPE:`ई प्रोटोटाइपमे डेमो सेविंग्स अकाउंट प्रयोग कएल गेल अछि।`,
  ACCOUNT_OPENING:`नव अकाउंट खोलबाक लेल मान्य पहचान प्रमाण, जेना आधार कार्ड, PAN अथवा पासपोर्ट, आ वर्तमान पताक प्रमाण आवश्यक अछि। कृपया मूल दस्तावेजक संग नजदीकी शाखामे जाउ।`,
  HOLIDAY_BANK:`SBI बैंकक शाखा सभ रवि दिन आ प्रत्येक मासक दोसर आ चौथ शनि दिन बंद रहैत अछि। सार्वजनिक, राष्ट्रीय आ क्षेत्रीय छुट्टीक पूरा सूची लेल SBI क आधिकारिक 'Holiday Calendar' देखू, किएक तँ त्योहारक तारीख राज्य अनुसार बदलि सकैत अछि।`,

  MAX_BALANCE:`सभ SBI अकाउंट लेल एकटा निश्चित अधिकतम बैलेंस नहि होइत अछि। ई अकाउंट प्रकार आ ओकर नियम पर निर्भर करैत अछि। वॉइस असिस्टेंट द्वारा बताओल कोनो निश्चित रकम पर निर्भर नहि करू।`,
  MINIMUM_BALANCE:`न्यूनतम बैलेंसक नियम अकाउंटक प्रकार अनुसार बदलि सकैत अछि। अपन विशेष सेविंग्स प्रोडक्टक आधिकारिक नियम देखू।`,
  UPI_FAILED:`जँ UPI भुगतान असफल भ' जाए तँ पहिने लेन-देनक स्थिति आ ई जाँच करू जे अहाँक अकाउंट सँ पैसा कटल अछि वा नहि। आवश्यकता पड़ला पर ट्रांजेक्शन ID सुरक्षित राखि आधिकारिक UPI/बैंक चैनल द्वारा शिकायत करू।`,
  UPI_PENDING:`जँ UPI भुगतान पेंडिंग अछि तँ तुरन्त फेर सँ भुगतान नहि करू। लेन-देनक स्थिति जाँच करू आ स्थिति स्पष्ट भेलाक बाद लाभार्थीक विवरण जाँच करू।`,
  CREDIT_CARD_DOCUMENTS:`क्रेडिट कार्ड प्राप्त करबाक लेल पहचान प्रमाण, जेना PAN कार्ड आ आधार कार्ड, वर्तमान पताक प्रमाण आ आयक प्रमाण, जेना पछिला 3 मासक वेतन स्लिप, बैंक स्टेटमेंट अथवा नवीनतम ITR, आवश्यक होयत।`,
  LOAN_DOCUMENTS:`लोन लेल आवेदन करैत समय सामान्यतः पहचान प्रमाण, पताक प्रमाण, पछिला 6 मासक बैंक स्टेटमेंट आ आयक प्रमाण, जेना वेतन स्लिप, Form 16 अथवा ITR, आवश्यक होइत अछि। सही दस्तावेजक सूची लोनक प्रकार अनुसार बदलि सकैत अछि।`,

  UPI_NOT_RECEIVED:`जँ अहाँक अकाउंट सँ पैसा कटल अछि मुदा प्राप्तकर्ताक पैसा नहि भेटल अछि तँ ट्रांजेक्शन ID सुरक्षित राखू आ आधिकारिक UPI ऐपमे dispute/complaint विकल्पक प्रयोग करू।`,
  ATM_CASH_NOT_RECEIVED:`जँ ATM सँ पैसा नहि निकलल मुदा अहाँक अकाउंट सँ पैसा कटल अछि तँ ट्रांजेक्शन ID/रसीद सुरक्षित राखू आ बैंकमे ATM dispute दर्ज करू।`,
  CARD_BLOCK:`जँ अहाँक डेबिट कार्ड हराए गेल अछि अथवा चोरी भ' गेल अछि तँ आधिकारिक बैंक चैनल द्वारा तुरन्त एकरा block/hotlist करू आ replacement लेल अनुरोध करू।`,
  PIN:`जँ अहाँ PIN बिसरि गेल छी तँ आधिकारिक ATM/मोबाइल/इंटरनेट बैंकिंग reset प्रक्रिया प्रयोग करू। अपन PIN कहियो ककरो संग साझा नहि करू।`,
  KYC:`KYC पूरा अथवा अपडेट करबाक लेल अपन मान्य पहचान आ पताक प्रमाण ल' क' नजदीकी SBI शाखामे जाउ। सुरक्षाक कारण सँ OTP अथवा PIN ककरो संग साझा नहि करू।`,

  NOMINEE:`Nominee जोड़बाक अथवा बदलबाक लेल बैंकक आधिकारिक प्रक्रिया अथवा शाखाक प्रयोग करू।`,
  CHEQUE:`चेकबुक लेल आधिकारिक बैंकिंग चैनल द्वारा अनुरोध क' सकैत छी। चेक पर कहियो OTP, PIN अथवा लॉगिन विवरण नहि लिखू।`,
  CASH_DEPOSIT:`नगद जमा करबाक लेल अधिकृत शाखाक काउंटर अथवा cash-deposit machine प्रयोग करू आ रसीद सुरक्षित राखू।`,
  CASH_WITHDRAWAL:`अहाँ ATM अथवा शाखा सँ नगद निकालि सकैत छी। अपन PIN कहियो साझा नहि करू आ लेन-देनक रसीद सुरक्षित राखू।`,
  CARD_LIMIT:`डेबिट कार्ड आ ATM क लिमिट कार्ड/अकाउंटक प्रकार पर निर्भर करैत अछि। अपन आधिकारिक कार्ड limit जाँच करू; प्रोटोटाइप कोनो एकटा सार्वभौमिक limit नहि मानैत अछि।`,
  TRANSFER_LIMIT:`UPI आ fund-transfer limits बैंक, अकाउंट आ payment method अनुसार बदलि सकैत अछि। पैसा ट्रांसफर करबाक पहिने अपन आधिकारिक ऐपमे वर्तमान limit जाँच करू।`,
  CHARGES:`बैंकक charges सेवा आ अकाउंटक प्रकार पर निर्भर करैत अछि। कोनो fee amount पर निर्भर करबाक पहिने वर्तमान आधिकारिक schedule जाँच करू।`,
  INTEREST:`Savings आ FD interest rates प्रोडक्ट पर निर्भर करैत अछि आ बदलि सकैत अछि। निर्णय लेबाक पहिने वर्तमान आधिकारिक rate जाँच करू।`,
  FD:`Fixed Deposit मे चुनल गेल अवधि लेल पैसा जमा राखल जाइत अछि आ तकरा पर ब्याज भेटैत अछि। Rates आ premature-withdrawal क नियम प्रोडक्ट अनुसार बदलि सकैत अछि।`,
  LOAN:`अहाँ YONO ऐप अथवा इंटरनेट बैंकिंग द्वारा Home Loan, Personal Loan, Car Loan अथवा Education Loan लेल ऑनलाइन आवेदन क' सकैत छी। पात्रता आ आवश्यक दस्तावेजक जानकारी लेल नजदीकी शाखामे जाउ.`,

  LOAN_EMI:`अहाँक EMI आ due date अहाँक loan account पर निर्भर करैत अछि। ई डेमो कोनो निश्चित EMI क अनुमान नहि लगबैत अछि; आधिकारिक loan statement/app मे जाँच करू।`,
  MOBILE_BANKING:`मोबाइल/नेट बैंकिंग लेल केवल आधिकारिक बैंक ऐप अथवा वेबसाइटक प्रयोग करू। अनजान लिंक पर login details नहि दिअ।`,
  PASSWORD:`जँ अहाँ password बिसरि गेल छी तँ आधिकारिक password-reset प्रक्रिया प्रयोग करू। अपन password, OTP, PIN अथवा CVV ककरो संग साझा नहि करू।`,
  FRAUD:`कोनो अनधिकृत लेन-देन देखाइ पड़ला पर संबंधित कार्ड/अकाउंट तुरन्त सुरक्षित करू, आधिकारिक बैंक चैनल द्वारा रिपोर्ट करू आ लेन-देनक विवरण सुरक्षित राखू। OTP अथवा PIN ककरो संग साझा नहि करू।`,
  COMPLAINT:`शिकायत दर्ज करबाक लेल आधिकारिक बैंकक grievance/customer-care channel अथवा शाखाक प्रयोग करू। Complaint/reference number सुरक्षित राखू।`,
  ACCOUNT_STATUS:`डेमो अकाउंटक status Active अछि। अपन वास्तविक अकाउंटक status आधिकारिक बैंकिंग चैनल द्वारा जाँच करू।`,
  BANK_DETAILS:`ई प्रोटोटाइपमे अकाउंट, भुगतान, कार्ड, KYC, शाखा आ ग्राहक सुरक्षासँ संबंधित SBI voice-banking use cases देखाओल गेल अछि।`,
  HELP:`अहाँ balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud आ complaint संबंधी प्रश्न पूछि सकैत छी।`,
  UNKNOWN_INTENT:`हम अहाँक प्रश्न पूरा तरह नहि बुझि सकलहुँ। सरल शब्दमे फेर सँ पूछबाक प्रयास करू, जेना “हमर balance कतेक अछि?”, “हमर UPI payment pending अछि”, “हमर card हराए गेल अछि” अथवा “नजदीकी ATM कतय अछि?”`
},
  ml: {
  CHECK_BALANCE:`നിങ്ങളുടെ ഡെമോ സേവിംഗ്സ് അക്കൗണ്ടിലെ ലഭ്യമായ ബാലൻസ് ₹12,500 ആണ്. ഇത് പ്രോട്ടോടൈപ്പിനായി ഉപയോഗിക്കുന്ന മോക്ക് ഡാറ്റയാണ്.`,
  CREDIT_CARD_APPLICATION:`ക്രെഡിറ്റ് കാർഡിന് അപേക്ഷിക്കാൻ YONO ആപ്പ് അല്ലെങ്കിൽ ഇന്റർനെറ്റ് ബാങ്കിംഗ് വഴി ഓൺലൈനായി അപേക്ഷിക്കാം. അല്ലെങ്കിൽ നിങ്ങളുടെ വരുമാനവും തിരിച്ചറിയൽ രേഖകളും സഹിതം അടുത്തുള്ള ശാഖ സന്ദർശിക്കാം.`,
  DEBIT_CARD_APPLICATION:`പുതിയ ഡെബിറ്റ് കാർഡിന് അപേക്ഷിക്കാൻ YONO ആപ്പ് അല്ലെങ്കിൽ ഇന്റർനെറ്റ് ബാങ്കിംഗിൽ ലോഗിൻ ചെയ്ത് 'Card Services' എന്ന വിഭാഗത്തിൽ പോയി അപേക്ഷ സമർപ്പിക്കാം. നിങ്ങളുടെ ഹോം ബ്രാഞ്ചിൽ നേരിട്ടും അപേക്ഷിക്കാം.`,

  ACCOUNT_NUMBER:`നിങ്ങളുടെ ഡെമോ അക്കൗണ്ട് നമ്പറിന്റെ അവസാന നാല് അക്കങ്ങൾ 1234 ആണ്. സുരക്ഷാ കാരണങ്ങളാൽ മുഴുവൻ അക്കൗണ്ട് നമ്പർ പറയുന്നതല്ല.`,
  MINI_STATEMENT:`സമീപകാല ഇടപാടുകൾ: ഓഗസ്റ്റ് 14-ന് ₹5,000 പണം നിക്ഷേപിച്ചു, ഓഗസ്റ്റ് 12-ന് ₹500 UPI പേയ്മെന്റ് നടത്തി, ഓഗസ്റ്റ് 10-ന് ₹2,000 ATM വഴി പിൻവലിച്ചു.`,
  BANK_TIMINGS:`ഈ ഡെമോയിൽ ശാഖയുടെ സമയം രാവിലെ 10 മണി മുതൽ വൈകുന്നേരം 4 മണി വരെയാണ്. അവധി ദിവസങ്ങളിൽ സമയം മാറാം.`,
  NEARBY_BRANCH:`ഈ പ്രോട്ടോടൈപ്പ് ഡെമോയിൽ നിങ്ങളുടെ അടുത്തുള്ള ശാഖ സിവിൽ ലൈൻസ്, പ്രയാഗ്രാജ് എന്ന് കാണിച്ചിരിക്കുന്നു. യഥാർത്ഥ സമയത്തെ ദൂരവും ലൈവ് ട്രാക്കിംഗും ലഭിക്കാൻ മാപ്പ് APIയും ലൊക്കേഷൻ അനുമതിയും ചേർക്കേണ്ടതുണ്ട്.`,

  DEBIT_CARD_DOCUMENTS:`നിങ്ങളുടെ ബാങ്ക് അക്കൗണ്ടിന്റെ KYC പൂർണ്ണമായി അപ്ഡേറ്റ് ചെയ്തിട്ടുണ്ടെങ്കിൽ സാധാരണയായി ഡെബിറ്റ് കാർഡിന് പ്രത്യേക രേഖകൾ ആവശ്യമില്ല. പുതിയ അക്കൗണ്ടിന് സാധാരണ തിരിച്ചറിയൽ രേഖയായ ആധാർ, PAN എന്നിവയും വിലാസത്തിന്റെ തെളിവും മതിയാകും.`,
  KYC_DOCUMENTS:`KYC പൂർത്തിയാക്കാൻ സാധുവായ തിരിച്ചറിയൽ രേഖ, ഉദാഹരണത്തിന് ആധാർ കാർഡ്, PAN കാർഡ്, വോട്ടർ ID അല്ലെങ്കിൽ പാസ്‌പോർട്ട്, കൂടാതെ നിലവിലെ വിലാസത്തിന്റെ തെളിവും ആവശ്യമാണ്. ഈ അസൽ രേഖകളും അവയുടെ പകർപ്പുകളും സഹിതം അടുത്തുള്ള ശാഖ സന്ദർശിക്കുക.`,

  ATM:`ഈ ഡെമോയിൽ സിവിൽ ലൈൻസ്, പ്രയാഗ്രാജിലുള്ള SBI ATM ആണ് കാണിച്ചിരിക്കുന്നത്. യഥാർത്ഥ ATM കണ്ടെത്താൻ ലൊക്കേഷൻ അനുമതി ആവശ്യമാണ്.`,
  IFSC:`പ്രോട്ടോടൈപ്പിൽ ഡെമോ IFSC SBIN0000000 ആണ് ഉപയോഗിച്ചിരിക്കുന്നത്. യഥാർത്ഥ ട്രാൻസ്ഫറിന് എപ്പോഴും നിങ്ങളുടെ ശാഖയുടെ ഔദ്യോഗിക IFSC ഉപയോഗിക്കുക.`,
  ACCOUNT_TYPE:`ഈ പ്രോട്ടോടൈപ്പിൽ ഒരു ഡെമോ സേവിംഗ്സ് അക്കൗണ്ടാണ് ഉപയോഗിച്ചിരിക്കുന്നത്.`,
  ACCOUNT_OPENING:`പുതിയ അക്കൗണ്ട് തുറക്കാൻ സാധുവായ തിരിച്ചറിയൽ രേഖ, ഉദാഹരണത്തിന് ആധാർ കാർഡ്, PAN അല്ലെങ്കിൽ പാസ്‌പോർട്ട്, കൂടാതെ നിലവിലെ വിലാസത്തിന്റെ തെളിവും ആവശ്യമാണ്. അസൽ രേഖകളുമായി അടുത്തുള്ള ശാഖ സന്ദർശിക്കുക.`,
  HOLIDAY_BANK:`SBI ബാങ്കിന്റെ ശാഖകൾ എല്ലാ ഞായറാഴ്ചകളിലും എല്ലാ മാസത്തെയും രണ്ടാമത്തെയും നാലാമത്തെയും ശനിയാഴ്ചകളിലും അടഞ്ഞിരിക്കും. പൊതു, ദേശീയ, പ്രാദേശിക അവധികളുടെ പൂർണ്ണ പട്ടികയ്ക്കായി SBIയുടെ ഔദ്യോഗിക 'Holiday Calendar' പരിശോധിക്കുക, കാരണം ഉത്സവങ്ങളുടെ തീയതികൾ സംസ്ഥാനത്തിനനുസരിച്ച് മാറാം.`,

  MAX_BALANCE:`എല്ലാ SBI അക്കൗണ്ടുകൾക്കും ഒരേ പരമാവധി ബാലൻസ് ഇല്ല. ഇത് അക്കൗണ്ടിന്റെ തരത്തെയും അതിന്റെ നിബന്ധനകളെയും ആശ്രയിച്ചിരിക്കുന്നു. വോയ്സ് അസിസ്റ്റന്റ് പറയുന്ന ഒരു നിശ്ചിത തുകയെ മാത്രം ആശ്രയിക്കരുത്.`,
  MINIMUM_BALANCE:`മിനിമം ബാലൻസ് സംബന്ധിച്ച നിയമങ്ങൾ അക്കൗണ്ടിന്റെ തരത്തിനനുസരിച്ച് മാറാം. നിങ്ങളുടെ പ്രത്യേക സേവിംഗ്സ് പ്രോഡക്റ്റിന്റെ ഔദ്യോഗിക നിബന്ധനകൾ പരിശോധിക്കുക.`,
  UPI_FAILED:`UPI പേയ്മെന്റ് പരാജയപ്പെട്ടാൽ ആദ്യം ഇടപാടിന്റെ സ്റ്റാറ്റസും നിങ്ങളുടെ അക്കൗണ്ടിൽ നിന്ന് പണം ഡെബിറ്റ് ചെയ്തിട്ടുണ്ടോ എന്നും പരിശോധിക്കുക. ആവശ്യമെങ്കിൽ ട്രാൻസാക്ഷൻ ID സൂക്ഷിച്ച് ഔദ്യോഗിക UPI/ബാങ്ക് ചാനൽ വഴി പരാതി നൽകുക.`,
  UPI_PENDING:`UPI പേയ്മെന്റ് pending ആണെങ്കിൽ ഉടൻ വീണ്ടും പണം അയയ്ക്കരുത്. ഇടപാടിന്റെ സ്റ്റാറ്റസ് പരിശോധിക്കുകയും സ്റ്റാറ്റസ് വ്യക്തമാക്കിയ ശേഷം ഗുണഭോക്താവിന്റെ വിവരങ്ങൾ പരിശോധിക്കുകയും ചെയ്യുക.`,
  CREDIT_CARD_DOCUMENTS:`ക്രെഡിറ്റ് കാർഡ് ലഭിക്കാൻ തിരിച്ചറിയൽ രേഖയായ PAN കാർഡ്, ആധാർ കാർഡ്, നിലവിലെ വിലാസത്തിന്റെ തെളിവ്, വരുമാനത്തിന്റെ തെളിവ് എന്നിവ ആവശ്യമാണ്. ഉദാഹരണത്തിന് കഴിഞ്ഞ 3 മാസത്തെ ശമ്പള സ്ലിപ്പുകൾ, ബാങ്ക് സ്റ്റേറ്റ്മെന്റ് അല്ലെങ്കിൽ ഏറ്റവും പുതിയ ITR.`,
  LOAN_DOCUMENTS:`ലോണിന് അപേക്ഷിക്കുമ്പോൾ സാധാരണയായി തിരിച്ചറിയൽ രേഖ, വിലാസത്തിന്റെ തെളിവ്, കഴിഞ്ഞ 6 മാസത്തെ ബാങ്ക് സ്റ്റേറ്റ്മെന്റ്, വരുമാനത്തിന്റെ തെളിവ് എന്നിവ ആവശ്യമാണ്. ഉദാഹരണത്തിന് ശമ്പള സ്ലിപ്പുകൾ, Form 16 അല്ലെങ്കിൽ ITR. ആവശ്യമായ രേഖകളുടെ കൃത്യമായ പട്ടിക ലോൺ തരത്തിനനുസരിച്ച് മാറാം.`,

  UPI_NOT_RECEIVED:`നിങ്ങളുടെ അക്കൗണ്ടിൽ നിന്ന് പണം ഡെബിറ്റ് ചെയ്തെങ്കിലും സ്വീകരിക്കുന്നയാൾക്ക് പണം ലഭിച്ചിട്ടില്ലെങ്കിൽ ട്രാൻസാക്ഷൻ ID സൂക്ഷിച്ച് ഔദ്യോഗിക UPI ആപ്പിലെ dispute/complaint ഓപ്ഷൻ ഉപയോഗിക്കുക.`,
  ATM_CASH_NOT_RECEIVED:`ATM പണം നൽകിയില്ലെങ്കിലും നിങ്ങളുടെ അക്കൗണ്ടിൽ നിന്ന് പണം ഡെബിറ്റ് ചെയ്തിട്ടുണ്ടെങ്കിൽ ട്രാൻസാക്ഷൻ ID/രസീത് സൂക്ഷിച്ച് ബാങ്കിൽ ATM dispute രജിസ്റ്റർ ചെയ്യുക.`,
  CARD_BLOCK:`നിങ്ങളുടെ ഡെബിറ്റ് കാർഡ് നഷ്ടപ്പെടുകയോ മോഷണം പോകുകയോ ചെയ്താൽ ഔദ്യോഗിക ബാങ്ക് ചാനൽ വഴി ഉടൻ അത് block/hotlist ചെയ്യുകയും replacement ആവശ്യപ്പെടുകയും ചെയ്യുക.`,
  PIN:`PIN മറന്നാൽ ഔദ്യോഗിക ATM/മൊബൈൽ/ഇന്റർനെറ്റ് ബാങ്കിംഗ് reset പ്രക്രിയ ഉപയോഗിക്കുക. നിങ്ങളുടെ PIN ഒരിക്കലും മറ്റാരുമായും പങ്കിടരുത്.`,
  KYC:`KYC പൂർത്തിയാക്കാനോ അപ്ഡേറ്റ് ചെയ്യാനോ സാധുവായ തിരിച്ചറിയൽ രേഖയും വിലാസത്തിന്റെ തെളിവും സഹിതം അടുത്തുള്ള SBI ശാഖ സന്ദർശിക്കുക. സുരക്ഷാ കാരണങ്ങളാൽ OTP അല്ലെങ്കിൽ PIN മറ്റാരുമായും പങ്കിടരുത്.`,

  NOMINEE:`Nominee ചേർക്കാനോ മാറ്റാനോ ബാങ്കിന്റെ ഔദ്യോഗിക നടപടിക്രമം അല്ലെങ്കിൽ ശാഖ ഉപയോഗിക്കുക.`,
  CHEQUE:`ചെക്ക്ബുക്കിനായി ഔദ്യോഗിക ബാങ്കിംഗ് ചാനൽ വഴി അപേക്ഷിക്കാം. ചെക്കിൽ ഒരിക്കലും OTP, PIN അല്ലെങ്കിൽ ലോഗിൻ വിവരങ്ങൾ എഴുതരുത്.`,
  CASH_DEPOSIT:`പണം നിക്ഷേപിക്കാൻ ഔദ്യോഗിക ശാഖയിലെ കൗണ്ടർ അല്ലെങ്കിൽ cash-deposit machine ഉപയോഗിക്കുക. രസീത് സൂക്ഷിക്കുക.`,
  CASH_WITHDRAWAL:`ATM അല്ലെങ്കിൽ ശാഖ വഴി പണം പിൻവലിക്കാം. നിങ്ങളുടെ PIN ഒരിക്കലും പങ്കിടരുത്. ഇടപാടിന്റെ രസീത് സൂക്ഷിക്കുക.`,
  CARD_LIMIT:`ഡെബിറ്റ് കാർഡ്, ATM പരിധികൾ കാർഡ്/അക്കൗണ്ട് തരത്തിനനുസരിച്ച് മാറാം. നിങ്ങളുടെ ഔദ്യോഗിക കാർഡ് limit പരിശോധിക്കുക; പ്രോട്ടോടൈപ്പ് ഒരു പൊതുവായ limit അനുമാനിക്കുന്നില്ല.`,
  TRANSFER_LIMIT:`UPI, fund-transfer limits എന്നിവ ബാങ്ക്, അക്കൗണ്ട്, payment method എന്നിവ അനുസരിച്ച് മാറാം. പണം ട്രാൻസ്ഫർ ചെയ്യുന്നതിന് മുമ്പ് ഔദ്യോഗിക ആപ്പിലെ നിലവിലെ limit പരിശോധിക്കുക.`,
  CHARGES:`ബാങ്ക് charges സേവനത്തെയും അക്കൗണ്ട് തരത്തെയും ആശ്രയിച്ചിരിക്കുന്നു. ഏതെങ്കിലും fee amount ആശ്രയിക്കുന്നതിന് മുമ്പ് നിലവിലെ ഔദ്യോഗിക schedule പരിശോധിക്കുക.`,
  INTEREST:`Savings, FD interest rates പ്രോഡക്റ്റിനനുസരിച്ച് മാറുകയും കാലാനുസൃതമായി മാറ്റം വരികയും ചെയ്യാം. തീരുമാനമെടുക്കുന്നതിന് മുമ്പ് നിലവിലെ ഔദ്യോഗിക rate പരിശോധിക്കുക.`,
  FD:`Fixed Depositൽ തിരഞ്ഞെടുത്ത കാലയളവിലേക്ക് പണം നിക്ഷേപിക്കുകയും അതിന് പലിശ ലഭിക്കുകയും ചെയ്യുന്നു. Rates, premature-withdrawal നിയമങ്ങൾ എന്നിവ പ്രോഡക്റ്റിനനുസരിച്ച് മാറാം.`,
  LOAN:`YONO ആപ്പ് അല്ലെങ്കിൽ ഇന്റർനെറ്റ് ബാങ്കിംഗ് വഴി Home Loan, Personal Loan, Car Loan അല്ലെങ്കിൽ Education Loan എന്നിവയ്ക്ക് ഓൺലൈനായി അപേക്ഷിക്കാം. യോഗ്യതയും ആവശ്യമായ രേഖകളും അറിയാൻ അടുത്തുള്ള ശാഖ സന്ദർശിക്കുക.`,

  LOAN_EMI:`നിങ്ങളുടെ EMIയും due dateഉം നിങ്ങളുടെ loan accountനെ ആശ്രയിച്ചിരിക്കുന്നു. ഈ ഡെമോ കൃത്യമായ EMI അനുമാനിക്കുന്നില്ല; ഔദ്യോഗിക loan statement/appൽ പരിശോധിക്കുക.`,
  MOBILE_BANKING:`മൊബൈൽ/നെറ്റ് ബാങ്കിംഗിനായി ഔദ്യോഗിക ബാങ്ക് ആപ്പോ വെബ്സൈറ്റോ മാത്രം ഉപയോഗിക്കുക. അറിയാത്ത ലിങ്കുകളിൽ login details നൽകരുത്.`,
  PASSWORD:`Password മറന്നാൽ ഔദ്യോഗിക password-reset പ്രക്രിയ ഉപയോഗിക്കുക. Password, OTP, PIN അല്ലെങ്കിൽ CVV ഒരിക്കലും മറ്റാരുമായും പങ്കിടരുത്.`,
  FRAUD:`അനധികൃത ഇടപാട് ശ്രദ്ധയിൽപ്പെട്ടാൽ ബന്ധപ്പെട്ട കാർഡ്/അക്കൗണ്ട് ഉടൻ സുരക്ഷിതമാക്കുക, ഔദ്യോഗിക ബാങ്ക് ചാനൽ വഴി റിപ്പോർട്ട് ചെയ്യുക, ഇടപാട് വിവരങ്ങൾ സൂക്ഷിക്കുക. OTP അല്ലെങ്കിൽ PIN ഒരിക്കലും പങ്കിടരുത്.`,
  COMPLAINT:`പരാതി നൽകാൻ ഔദ്യോഗിക ബാങ്കിന്റെ grievance/customer-care channel അല്ലെങ്കിൽ ശാഖ ഉപയോഗിക്കുക. Complaint/reference number സൂക്ഷിക്കുക.`,
  ACCOUNT_STATUS:`ഡെമോ അക്കൗണ്ടിന്റെ status Active ആണ്. നിങ്ങളുടെ യഥാർത്ഥ അക്കൗണ്ടിന്റെ status ഔദ്യോഗിക ബാങ്കിംഗ് ചാനൽ വഴി പരിശോധിക്കുക.`,
  BANK_DETAILS:`ഈ പ്രോട്ടോടൈപ്പിൽ അക്കൗണ്ടുകൾ, പേയ്മെന്റുകൾ, കാർഡുകൾ, KYC, ശാഖകൾ, ഉപഭോക്തൃ സുരക്ഷ എന്നിവയുമായി ബന്ധപ്പെട്ട SBI voice-banking use cases ആണ് കാണിച്ചിരിക്കുന്നത്.`,
  HELP:`balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud, complaint എന്നിവയെക്കുറിച്ച് നിങ്ങൾക്ക് ചോദിക്കാം.`,
  UNKNOWN_INTENT:`നിങ്ങളുടെ ചോദ്യം പൂർണ്ണമായി മനസ്സിലായില്ല. ലളിതമായ വാക്കുകളിൽ വീണ്ടും ചോദിക്കുക. ഉദാഹരണത്തിന് “എന്റെ balance എത്രയാണ്?”, “എന്റെ UPI payment pending ആണ്”, “എന്റെ card നഷ്ടപ്പെട്ടു” അല്ലെങ്കിൽ “അടുത്തുള്ള ATM എവിടെയാണ്?”`
},
  mni: {
  CHECK_BALANCE:`ꯅꯪꯒꯤ ꯗꯦꯃꯣ ꯁꯦꯚꯤꯡꯁ ꯑꯀꯥꯎꯟꯇꯇꯥ ꯂꯩꯕ ꯃꯊꯧ ꯇꯥꯕ ꯕꯦꯂꯦꯟꯁ ₹12,500 ꯑꯣꯏ꯫ ꯃꯁꯤ ꯄ꯭ꯔꯣꯇꯣꯇꯥꯏꯞꯄꯨ ꯅꯤꯡꯊꯤꯕ ꯃꯣꯛ ꯗꯥꯇꯥ ꯑꯃꯅꯤ꯫`,
  
  CREDIT_CARD_APPLICATION:`ꯀ꯭ꯔꯦꯗꯤꯠ ꯀꯥꯔꯗ ꯑꯃꯥ ꯄꯥꯝꯕ ꯂꯣꯏꯅꯅ ꯌꯥꯕꯒꯤꯗꯃꯛ YONO ꯑꯦꯞ ꯅꯠꯠ꯭ꯔꯒꯥ ꯏꯟꯇꯔꯅꯦꯠ ꯕꯦꯡꯀꯤꯡꯒꯤ ꯃꯇꯨꯡꯏꯟꯅ ꯑꯣꯅꯂꯥꯏꯟꯅ ꯑꯥꯄ꯭ꯂꯤꯀꯦꯁꯟ ꯇꯧꯕꯥ ꯌꯥꯏ꯫ ꯅꯠꯠ꯭ꯔꯒꯥ ꯅꯪꯒꯤ ꯑꯥꯏ ꯑꯣꯔ ꯑꯣꯏꯕꯒꯤ ꯄ꯭ꯔꯨꯐ ꯑꯃꯁꯨꯡ ꯍꯧꯖꯤꯛ ꯂꯩꯕꯥ ꯃꯊꯧ ꯇꯥꯕꯥ ꯊꯥꯛꯇꯥ ꯂꯩꯕꯥ ꯕꯦꯡꯛ ꯕ꯭ꯔꯥꯟꯆꯇꯥ ꯆꯠꯇꯨꯅ ꯑꯥꯄ꯭ꯂꯤꯀꯦꯁꯟ ꯇꯧꯕꯥ ꯌꯥꯏ꯫`,
  
  DEBIT_CARD_APPLICATION:`ꯅꯧꯕꯥ ꯗꯦꯕꯤꯠ ꯀꯥꯔꯗ ꯑꯃꯥ ꯄꯥꯝꯕꯒꯤꯗꯃꯛ YONO ꯑꯦꯞ ꯅꯠꯠ꯭ꯔꯒꯥ ꯏꯟꯇꯔꯅꯦꯠ ꯕꯦꯡꯀꯤꯡꯗꯥ ꯂꯣꯒ-ꯏꯟ ꯇꯧꯗꯨꯅ ꯑꯃꯨꯛꯀꯥ 'Card Services' ꯗꯥ ꯆꯠꯇꯨꯅ ꯑꯥꯄ꯭ꯂꯤꯀꯦꯁꯟ ꯄꯤꯕꯥ ꯌꯥꯏ꯫ ꯅꯪꯒꯤ ꯍꯣꯝ ꯕ꯭ꯔꯥꯟꯆꯇꯥ ꯆꯠꯇꯨꯅ ꯑꯐ꯭ꯂꯥꯏꯟ ꯑꯣꯏꯅꯁꯨ ꯇꯧꯕꯥ ꯌꯥꯏ꯫`,

  ACCOUNT_NUMBER:`ꯅꯪꯒꯤ ꯗꯦꯃꯣ ꯑꯀꯥꯎꯟꯇ ꯅꯝꯕꯔꯒꯤ ꯑꯔꯥꯏꯕꯥ ꯃꯔꯤ ꯅꯝꯕꯔꯗꯤ 1234 ꯑꯣꯏ꯫ ꯁꯦꯐꯇꯤꯒꯤ ꯃꯔꯝꯅꯥ ꯑꯀꯥꯎꯟꯇ ꯅꯝꯕꯔ ꯄꯨꯝꯅꯃꯛ ꯅꯣꯡꯉꯤꯗꯕꯅꯤ꯫`,
  
  MINI_STATEMENT:`ꯍꯧꯖꯤꯛ ꯇꯧꯕꯥ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ: 14 ꯑꯒꯁꯇꯇꯥ ₹5,000 ꯀꯦꯁ ꯗꯤꯄꯣꯖꯤꯠ, 12 ꯑꯒꯁꯇꯇꯥ ₹500 UPI ꯄꯦꯃꯦꯟꯇ, ꯑꯃꯁꯨꯡ 10 ꯑꯒꯁꯇꯇꯥ ₹2,000 ATM ꯅꯤꯕꯥ ꯅꯝꯅꯥ ꯂꯧꯕꯥ ꯑꯣꯏꯔꯦ꯫`,
  
  BANK_TIMINGS:`ꯃꯁꯤꯒꯤ ꯗꯦꯃꯣꯒꯤꯗꯃꯛ ꯕ꯭ꯔꯥꯟꯆꯒꯤ ꯃꯇꯝꯗꯤ ꯅꯨꯃꯤꯠꯇꯒꯤ ꯅꯨꯃꯤꯠ ꯄꯨꯡ 10 ꯗꯒꯤ ꯅꯨꯃꯤꯠꯇꯥ ꯄꯨꯡ 4 ꯐꯥꯑꯣꯕꯥꯅꯤ꯫ ꯍꯣꯂꯤꯗꯦꯒꯤ ꯃꯇꯝꯗꯤ ꯃꯁꯤꯒꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ ꯌꯥꯏ꯫`,
  
  NEARBY_BRANCH:`ꯃꯁꯤꯒꯤ ꯄ꯭ꯔꯣꯇꯣꯇꯥꯏꯞ ꯗꯦꯃꯣꯗꯥ ꯅꯪꯒꯤ ꯅꯤꯑꯔꯁ꯭ꯠ ꯕ꯭ꯔꯥꯟꯆ ꯑꯁꯤ ꯁꯤꯕꯤꯜ ꯂꯥꯏꯟꯁ, ꯄ꯭ꯔꯌꯥꯒ꯭ꯔꯥꯖ ꯑꯣꯏꯅꯥ ꯎꯠꯂꯤ꯫ ꯔꯤꯌꯦꯜ-ꯇꯥꯏꯝ ꯗꯤꯁꯇꯦꯟꯁ ꯑꯃꯁꯨꯡ ꯂꯥꯏꯚ ꯇ꯭ꯔꯦꯀꯤꯡꯒꯤꯗꯃꯛ ꯃꯦꯞ API ꯑꯃꯁꯨꯡ ꯂꯣꯀꯦꯁꯟ ꯄꯔꯃꯤꯁꯟ ꯂꯣꯏꯁꯤꯟꯕꯥ ꯃꯊꯧ ꯇꯥꯏ꯫`,

  DEBIT_CARD_DOCUMENTS:`ꯍꯧꯖꯤꯛ ꯂꯩꯕꯥ ꯕꯦꯡꯛ ꯑꯀꯥꯎꯟꯇ ꯑꯁꯤꯒꯤ KYC ꯃꯄꯨꯡ ꯐꯥꯅꯥ ꯑꯄꯗꯦꯠ ꯇꯧꯔꯕꯗꯤ ꯗꯦꯕꯤꯠ ꯀꯥꯔꯗꯒꯤꯗꯃꯛ ꯈꯨꯗꯝ ꯑꯃꯥ ꯃꯈꯥ ꯇꯥꯅꯥ ꯃꯊꯧ ꯇꯥꯕꯥ ꯂꯩꯇꯦ꯫ ꯅꯧꯕꯥ ꯑꯀꯥꯎꯟꯇꯒꯤꯗꯃꯛ ꯑꯥꯗꯥꯔ, PAN ꯑꯃꯁꯨꯡ ꯄꯥꯁ ꯂꯩꯕꯥꯒꯤ ꯄ꯭ꯔꯨꯐ ꯃꯊꯧ ꯇꯥꯏ꯫`,
  
  KYC_DOCUMENTS:`KYC ꯃꯄꯨꯡ ꯐꯥꯅꯥ ꯇꯧꯅꯕꯒꯤꯗꯃꯛ ꯃꯥꯟꯌ ꯏꯗꯦꯟꯇꯤꯇꯤ ꯄ꯭ꯔꯨꯐ, ꯑꯗꯥꯔ ꯀꯥꯔꯗ, PAN ꯀꯥꯔꯗ, ꯚꯣꯇꯔ ID ꯅꯠꯠ꯭ꯔꯒꯥ ꯄꯥꯁꯄꯣꯔꯠ, ꯑꯃꯁꯨꯡ ꯍꯧꯖꯤꯛ ꯂꯩꯕꯥ ꯄꯥꯁꯒꯤ ꯄ꯭ꯔꯨꯐ ꯃꯊꯧ ꯇꯥꯏ꯫ ꯃꯁꯤꯒꯤ ꯑꯣꯔꯤꯖꯤꯅꯦꯜ ꯗꯣꯀꯨꯃꯦꯟꯇꯁꯤꯡ ꯑꯃꯁꯨꯡ ꯃꯈꯣꯏꯒꯤ ꯀꯣꯄꯤ ꯂꯧꯗꯨꯅꯥ ꯅꯤꯑꯔꯁ꯭ꯠ ꯕ꯭ꯔꯥꯟꯆꯇꯥ ꯆꯠꯂꯨ꯫`,

  ATM:`ꯃꯁꯤꯒꯤ ꯗꯦꯃꯣꯗꯥ ꯁꯤꯕꯤꯜ ꯂꯥꯏꯟꯁ, ꯄ꯭ꯔꯌꯥꯒ꯭ꯔꯥꯖꯗꯥ ꯂꯩꯕꯥ SBI ATM ꯑꯃꯥ ꯎꯠꯂꯤ꯫ ꯔꯤꯌꯦꯜ ATM ꯑꯃꯥ ꯐꯪꯅꯕꯒꯤꯗꯃꯛ ꯂꯣꯀꯦꯁꯟ ꯄꯔꯃꯤꯁꯟ ꯃꯊꯧ ꯇꯥꯏ꯫`,
  
  IFSC:`ꯄ꯭ꯔꯣꯇꯣꯇꯥꯏꯞꯇꯥ ꯗꯦꯃꯣ IFSC SBIN0000000 ꯁꯦꯝꯅꯥ ꯁꯤꯖꯤꯟꯅꯔꯤ꯫ ꯔꯤꯌꯦꯜ ꯇ꯭ꯔꯥꯟꯁꯐꯔꯒꯤꯗꯃꯛ ꯅꯪꯒꯤ ꯕ꯭ꯔꯥꯟꯆꯒꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ IFSC ꯈꯛꯇꯥ ꯁꯤꯖꯤꯟꯅꯧ꯫`,
  
  ACCOUNT_TYPE:`ꯃꯁꯤꯒꯤ ꯄ꯭ꯔꯣꯇꯣꯇꯥꯏꯞꯇꯥ ꯗꯦꯃꯣ ꯁꯦꯚꯤꯡꯁ ꯑꯀꯥꯎꯟꯇ ꯑꯃꯥ ꯁꯤꯖꯤꯟꯅꯔꯤ꯫`,
  
  ACCOUNT_OPENING:`ꯅꯧꯕꯥ ꯑꯀꯥꯎꯟꯇ ꯑꯃꯥ ꯍꯥꯡꯅꯕꯒꯤꯗꯃꯛ ꯃꯥꯟꯌ ꯏꯗꯦꯟꯇꯤꯇꯤ ꯄ꯭ꯔꯨꯐ, ꯑꯗꯥꯔ ꯀꯥꯔꯗ, PAN ꯅꯠꯠ꯭ꯔꯒꯥ ꯄꯥꯁꯄꯣꯔꯠ, ꯑꯃꯁꯨꯡ ꯄꯥꯁ ꯂꯩꯕꯥꯒꯤ ꯄ꯭ꯔꯨꯐ ꯃꯊꯧ ꯇꯥꯏ꯫ ꯑꯣꯔꯤꯖꯤꯅꯦꯜ ꯗꯣꯀꯨꯃꯦꯟꯇꯁꯤꯡ ꯂꯧꯗꯨꯅꯥ ꯅꯤꯑꯔꯁ꯭ꯠ ꯕ꯭ꯔꯥꯟꯆꯇꯥ ꯆꯠꯂꯨ꯫`,
  
  HOLIDAY_BANK:`SBI ꯕꯦꯡꯛꯀꯤ ꯕ꯭ꯔꯥꯟꯆꯁꯤꯡ ꯄꯨꯝꯅꯃꯛ ꯅꯨꯃꯤꯠ ꯈꯨꯗꯤꯡꯃꯛ ꯑꯃꯁꯨꯡ ꯀꯩꯅꯥ ꯂꯩꯕꯥ ꯅꯤꯡꯊꯧ ꯁꯅꯤꯕꯥꯔ ꯅꯤꯈꯣꯏ ꯑꯃꯁꯨꯡ ꯅꯤꯈꯣꯏ ꯕꯥꯔ ꯗꯥ ꯀ꯭ꯂꯣꯖ ꯑꯣꯏ꯫ ꯄ꯭ꯔꯤꯖꯦꯟꯇ, ꯅꯦꯁꯅꯦꯜ ꯑꯃꯁꯨꯡ ꯔꯤꯖꯤꯑꯣꯅꯦꯜ ꯍꯣꯂꯤꯗꯦꯒꯤ ꯄꯨꯝꯅꯃꯛꯀꯤ ꯂꯤꯁ꯭ꯠꯒꯤꯗꯃꯛ SBI ꯒꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ 'Holiday Calendar' ꯌꯦꯡꯉꯨ꯫`,

  MAX_BALANCE:`SBI ꯑꯀꯥꯎꯟꯇ ꯄꯨꯝꯅꯃꯛꯀꯤꯗꯃꯛ ꯃꯐꯝ ꯑꯃꯗꯥ ꯃꯔꯨꯑꯣꯏꯕꯥ ꯃꯥꯛꯁꯤꯃꯝ ꯕꯦꯂꯦꯟꯁ ꯂꯩꯇꯦ꯫ ꯃꯁꯤ ꯑꯀꯥꯎꯟꯇꯀꯤ ꯇꯥꯏꯞ ꯑꯃꯁꯨꯡ ꯑꯃꯒꯤ ꯇꯔꯃꯁꯤꯡꯒꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ꯫ ꯚꯣꯏꯁ ꯑꯁꯤꯁ꯭ꯇꯦꯟꯇꯅꯥ ꯄꯤꯕꯥ ꯂꯣꯏꯅꯥ ꯐꯝꯕꯥ ꯃꯁꯤꯡ ꯑꯃꯥ ꯑꯃꯨꯛ ꯅꯝꯕꯥ ꯅꯤꯡꯊꯤꯅꯥ ꯃꯥꯟꯅꯕꯥ ꯇꯧꯕꯥ ꯅꯠꯇꯦ꯫`,
  
  MINIMUM_BALANCE:`ꯃꯤꯅꯤꯃꯝ ꯕꯦꯂꯦꯟꯁꯒꯤ ꯔꯨꯜꯁꯤꯡ ꯑꯀꯥꯎꯟꯇꯀꯤ ꯇꯥꯏꯞꯄꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ꯫ ꯅꯪꯒꯤ ꯁ꯭ꯄꯦꯁꯤꯐꯤꯛ ꯁꯦꯚꯤꯡꯁ ꯄ꯭ꯔꯣꯗꯛꯇꯀꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯇꯔꯃꯁꯤꯡ ꯌꯦꯡꯉꯨ꯫`,
  
  UPI_FAILED:`UPI ꯄꯦꯃꯦꯟꯇ ꯐꯦꯏꯂ ꯑꯣꯏꯔꯕꯗꯤ ꯑꯍꯥꯟꯕꯗꯥ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ ꯁ꯭ꯇꯦꯇꯁ ꯑꯃꯁꯨꯡ ꯑꯀꯥꯎꯟꯇꯇꯒꯤ ꯄꯥꯏꯁꯥ ꯀꯥꯗꯥ ꯂꯧꯈ꯭ꯔꯕ꯭ꯔꯥ ꯅꯠꯇ꯭ꯔꯥ ꯌꯦꯡꯉꯨ꯫ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ ID ꯊꯥꯛꯂꯣꯏꯅꯥ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ UPI/ꯕꯦꯡꯛ ꯆꯦꯅꯦꯜꯗꯥ ꯀꯝꯄ꯭ꯂꯦꯟ ꯇꯧꯕꯥ ꯌꯥꯏ꯫`,
  
  UPI_PENDING:`UPI ꯄꯦꯃꯦꯟꯇ ꯄꯦꯟꯗꯤꯡ ꯑꯣꯏꯔꯕꯗꯤ ꯈꯨꯗꯣꯡꯆꯥꯕꯥ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯄꯥꯏꯁꯥ ꯑꯃꯨꯛ ꯍꯟꯅꯥ ꯄꯤꯕꯥ ꯇꯧꯗꯣꯏ꯫ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ ꯁ꯭ꯇꯦꯇꯁ ꯌꯦꯡꯉꯨ ꯑꯃꯁꯨꯡ ꯁ꯭ꯇꯦꯇꯁ ꯁꯥꯐ ꯑꯣꯏꯔꯕꯥ ꯃꯇꯨꯡꯗꯥ ꯕꯦꯅꯦꯐꯤꯁꯤꯌꯥꯔꯤꯒꯤ ꯗꯦꯇꯥ ꯌꯦꯡꯉꯨ꯫`,
  
  CREDIT_CARD_DOCUMENTS:`ꯀ꯭ꯔꯦꯗꯤꯠ ꯀꯥꯔꯗ ꯐꯪꯅꯕꯒꯤꯗꯃꯛ PAN ꯀꯥꯔꯗ, ꯑꯗꯥꯔ ꯀꯥꯔꯗ, ꯍꯧꯖꯤꯛ ꯂꯩꯕꯥ ꯄꯥꯁꯒꯤ ꯄ꯭ꯔꯨꯐ ꯑꯃꯁꯨꯡ ꯏꯟꯀꯝ ꯄ꯭ꯔꯨꯐ ꯃꯊꯧ ꯇꯥꯏ꯫ ꯃꯁꯤꯗꯥ ꯃꯔꯨꯑꯣꯏꯅꯥ ꯄꯨꯟ 3 ꯊꯥꯒꯤ ꯁꯦꯂꯥꯔꯤ ꯁ꯭ꯂꯤꯞ, ꯕꯦꯡꯛ ꯁ꯭ꯇꯦꯠꯃꯦꯟꯇ ꯅꯠꯠ꯭ꯔꯒꯥ ꯅꯧꯕꯥ ITR ꯌꯥꯑꯣ꯫`,
  
  LOAN_DOCUMENTS:`ꯂꯣꯟ ꯑꯃꯥ ꯄꯥꯝꯕꯥ ꯃꯇꯝꯗꯥ ꯃꯔꯨꯑꯣꯏꯅꯥ ꯏꯗꯦꯟꯇꯤꯇꯤ ꯄ꯭ꯔꯨꯐ, ꯄꯥꯁꯒꯤ ꯄ꯭ꯔꯨꯐ, ꯂꯣꯏꯁꯤꯟꯕꯥ 6 ꯊꯥꯒꯤ ꯕꯦꯡꯛ ꯁ꯭ꯇꯦꯠꯃꯦꯟꯇ ꯑꯃꯁꯨꯡ ꯏꯟꯀꯝ ꯄ꯭ꯔꯨꯐ, ꯁꯦꯂꯥꯔꯤ ꯁ꯭ꯂꯤꯞ, Form 16 ꯅꯠꯠ꯭ꯔꯒꯥ ITR, ꯃꯊꯧ ꯇꯥꯏ꯫`,

  UPI_NOT_RECEIVED:`ꯅꯪꯒꯤ ꯑꯀꯥꯎꯟꯇꯗꯒꯤ ꯄꯥꯏꯁꯥ ꯀꯥꯗꯕꯥ ꯑꯣꯏꯕꯁꯨ ꯇꯥꯛꯄꯥ ꯃꯤꯗꯥ ꯄꯥꯏꯁꯥ ꯐꯪꯗꯕꯥ ꯑꯣꯏꯔꯕꯗꯤ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ ID ꯊꯥꯛꯂꯣꯏꯅꯥ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ UPI ꯑꯦꯞꯀꯤ dispute/complaint ꯑꯣꯄꯁꯟ ꯁꯤꯖꯤꯟꯅꯧ꯫`,
  
  ATM_CASH_NOT_RECEIVED:`ATM ꯅꯥ ꯀꯦꯁ ꯄꯤꯗꯕꯥ ꯑꯣꯏꯕꯁꯨ ꯑꯀꯥꯎꯟꯇꯗꯒꯤ ꯄꯥꯏꯁꯥ ꯀꯥꯗꯕꯥ ꯑꯣꯏꯔꯕꯗꯤ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ ID/ꯔꯤꯁꯤꯞꯇ ꯊꯥꯛꯂꯣꯏꯅꯥ ATM dispute ꯕꯦꯡꯛꯇꯥ ꯗꯥꯏꯖꯤꯟ ꯇꯧꯕꯥ ꯌꯥꯏ꯫`,
  
  CARD_BLOCK:`ꯅꯪꯒꯤ ꯗꯦꯕꯤꯠ ꯀꯥꯔꯗ ꯅꯣꯡꯃꯥ ꯅꯠꯠ꯭ꯔꯒꯥ ꯁ꯭ꯇꯣꯂꯦꯟ ꯑꯣꯏꯔꯕꯗꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯕꯦꯡꯛ ꯆꯦꯅꯦꯜꯗꯥ ꯃꯇꯝ ꯁꯥꯡꯅꯥ block/hotlist ꯇꯧꯗꯨꯅꯥ ꯔꯤꯄ꯭ꯂꯦꯁꯃꯦꯟꯇꯀꯤꯗꯃꯛ ꯑꯥꯄ꯭ꯂꯥꯏ ꯇꯧꯕꯥ ꯌꯥꯏ꯫`,
  
  PIN:`PIN ꯅꯤꯡꯊꯤꯅꯔꯕꯗꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ATM/ꯃꯣꯕꯥꯏꯂꯤ/ꯏꯟꯇꯔꯅꯦꯠ ꯕꯦꯡꯀꯤꯡꯒꯤ reset ꯄ꯭ꯔꯣꯁꯦꯁ ꯁꯤꯖꯤꯟꯅꯧ꯫ ꯅꯪꯒꯤ PIN ꯑꯗꯨ ꯑꯃꯇꯥ ꯑꯃꯒꯥ ꯁꯦꯌꯥꯔ ꯇꯧꯗꯣꯏ꯫`,
  
  KYC:`KYC ꯃꯄꯨꯡ ꯐꯥꯅꯥ ꯇꯧꯅꯕꯥ ꯅꯠꯠ꯭ꯔꯒꯥ ꯑꯄꯗꯦꯠ ꯇꯧꯅꯕꯥ ꯃꯥꯟꯌ ꯏꯗꯦꯟꯇꯤꯇꯤ ꯑꯃꯁꯨꯡ ꯄꯥꯁꯒꯤ ꯄ꯭ꯔꯨꯐ ꯂꯧꯗꯨꯅꯥ ꯅꯤꯑꯔꯁ꯭ꯠ SBI ꯕ꯭ꯔꯥꯟꯆꯇꯥ ꯆꯠꯂꯨ꯫ ꯁꯦꯐꯇꯤꯒꯤ ꯃꯔꯝꯅꯥ OTP ꯅꯠꯠ꯭ꯔꯒꯥ PIN ꯑꯃꯇꯥ ꯑꯃꯒꯥ ꯁꯦꯌꯥꯔ ꯇꯧꯗꯣꯏ꯫`,

  NOMINEE:`Nominee ꯑꯃꯥ ꯍꯥꯄꯆꯤꯅꯕꯥ ꯅꯠꯠ꯭ꯔꯒꯥ ꯁꯣꯂꯥꯏ ꯇꯧꯅꯕꯥ ꯕꯦꯡꯛꯀꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯄ꯭ꯔꯣꯁꯦꯗꯔ ꯅꯠꯠ꯭ꯔꯒꯥ ꯕ꯭ꯔꯥꯟꯆ ꯁꯤꯖꯤꯟꯅꯧ꯫`,
  
  CHEQUE:`ꯆꯦꯛꯕꯨꯛ ꯐꯪꯅꯕꯥ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯕꯦꯡꯀꯤꯡ ꯆꯦꯅꯦꯜ ꯊꯨꯒꯥꯏꯗꯨꯅꯥ ꯔꯤꯛꯋꯦꯁ꯭ꯠ ꯇꯧꯕꯥ ꯌꯥꯏ꯫ ꯆꯦꯛꯇꯥ OTP, PIN ꯅꯠꯠ꯭ꯔꯒꯥ ꯂꯣꯒꯤꯟ ꯗꯦꯇꯥ ꯃꯇꯥꯡ ꯑꯃꯇꯥ ꯏꯕꯥ ꯇꯧꯗꯣꯏ꯫`,
  
  CASH_DEPOSIT:`ꯀꯦꯁ ꯗꯤꯄꯣꯖꯤꯠ ꯇꯧꯅꯕꯥ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯕ꯭ꯔꯥꯟꯆ ꯀꯥꯎꯟꯇꯔ ꯅꯠꯠ꯭ꯔꯒꯥ cash-deposit machine ꯁꯤꯖꯤꯟꯅꯧ ꯑꯃꯁꯨꯡ ꯔꯤꯁꯤꯞꯇ ꯊꯥꯛꯂꯣꯏꯅꯥ ꯂꯥꯛꯄꯥ ꯇꯧꯉꯨ꯫`,
  
  CASH_WITHDRAWAL:`ATM ꯅꯠꯠ꯭ꯔꯒꯥ ꯕ꯭ꯔꯥꯟꯆꯗꯒꯤ ꯀꯦꯁ ꯂꯧꯕꯥ ꯌꯥꯏ꯫ PIN ꯑꯗꯨ ꯑꯃꯇꯥ ꯑꯃꯒꯥ ꯁꯦꯌꯥꯔ ꯇꯧꯗꯣꯏ ꯑꯃꯁꯨꯡ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ ꯔꯤꯁꯤꯞꯇ ꯊꯥꯛꯂꯣꯏꯅꯥ ꯂꯥꯛꯄꯥ ꯇꯧꯉꯨ꯫`,
  
  CARD_LIMIT:`ꯗꯦꯕꯤꯠ ꯀꯥꯔꯗ ꯑꯃꯁꯨꯡ ATM ꯂꯤꯃꯤꯠ ꯀꯥꯔꯗ/ꯑꯀꯥꯎꯟꯇꯀꯤ ꯇꯥꯏꯞꯄꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ꯫ ꯅꯪꯒꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯀꯥꯔꯗ ꯂꯤꯃꯤꯠ ꯌꯦꯡꯉꯨ; ꯄ꯭ꯔꯣꯇꯣꯇꯥꯏꯞꯅꯥ ꯑꯃꯥ ꯈꯛ ꯂꯩꯕꯥ ꯂꯤꯃꯤꯠ ꯅꯦꯜꯂꯤ꯫`,
  
  TRANSFER_LIMIT:`UPI ꯑꯃꯁꯨꯡ ꯐꯟꯗ-ꯇ꯭ꯔꯥꯟꯁꯐꯔ ꯂꯤꯃꯤꯇꯁꯤꯡ ꯕꯦꯡꯛ, ꯑꯀꯥꯎꯟꯇ ꯑꯃꯁꯨꯡ ꯄꯦꯃꯦꯟꯇ ꯃꯦꯊꯣꯗꯒꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ꯫ ꯄꯥꯏꯁꯥ ꯇ꯭ꯔꯥꯟꯁꯐꯔ ꯇꯧꯕꯒꯤ ꯃꯃꯥꯡꯗꯥ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯑꯦꯞꯇꯥ ꯍꯧꯖꯤꯛꯀꯤ ꯂꯤꯃꯤꯠ ꯌꯦꯡꯉꯨ꯫`,
  
  CHARGES:`ꯕꯦꯡꯛ ꯆꯥꯔꯖꯁꯤꯡ ꯁꯔꯚꯤꯁ ꯑꯃꯁꯨꯡ ꯑꯀꯥꯎꯟꯇꯀꯤ ꯇꯥꯏꯞ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ꯫ ꯐꯤꯒꯤ ꯑꯃꯥ ꯈꯛꯇꯥ ꯃꯥꯟꯅꯗꯅꯕꯒꯤ ꯃꯃꯥꯡꯗꯥ ꯍꯧꯖꯤꯛꯀꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯁ꯭ꯀꯦꯗ꯭ꯌꯨꯜ ꯌꯦꯡꯉꯨ꯫`,
  
  INTEREST:`ꯁꯦꯚꯤꯡꯁ ꯑꯃꯁꯨꯡ FD ꯏꯟꯇꯔꯦꯁ꯭ꯠ ꯔꯦꯠꯁꯤꯡ ꯄ꯭ꯔꯣꯗꯛꯇꯀꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ ꯑꯃꯁꯨꯡ ꯁꯣꯂꯥꯏ ꯌꯥꯏ꯫ ꯗꯤꯁꯤꯖꯟ ꯂꯧꯕꯒꯤ ꯃꯃꯥꯡꯗꯥ ꯍꯧꯖꯤꯛꯀꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯔꯦꯠ ꯌꯦꯡꯉꯨ꯫`,
  
  FD:`Fixed Deposit ꯑꯣꯏꯅꯥ ꯅꯪꯅꯥ ꯈꯟꯕꯥ ꯃꯇꯝ ꯐꯥꯑꯣꯕꯥ ꯄꯥꯏꯁꯥ ꯊꯥꯕꯥ ꯑꯃꯁꯨꯡ ꯃꯁꯤꯒꯤ ꯃꯊꯛꯇꯥ ꯏꯟꯇꯔꯦꯁ꯭ꯠ ꯐꯪꯕꯥ ꯌꯥꯏ꯫ ꯔꯦꯠ ꯑꯃꯁꯨꯡ ꯄ꯭ꯔꯤꯃꯦꯆꯨꯔ ꯋꯤꯊꯗ꯭ꯔꯣꯋꯂꯒꯤ ꯔꯨꯜꯁꯤꯡ ꯄ꯭ꯔꯣꯗꯛꯇꯀꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯁꯣꯂꯥꯏ꯫`,
  
  LOAN:`YONO ꯑꯦꯞ ꯅꯠꯠ꯭ꯔꯒꯥ ꯏꯟꯇꯔꯅꯦꯠ ꯕꯦꯡꯀꯤꯡꯗꯒꯤ Home Loan, Personal Loan, Car Loan ꯅꯠꯠ꯭ꯔꯒꯥ Education Loanꯒꯤꯗꯃꯛ ꯑꯣꯅꯂꯥꯏꯟ ꯑꯥꯄ꯭ꯂꯥꯏ ꯇꯧꯕꯥ ꯌꯥꯏ꯫ ꯑꯦꯂꯤꯖꯤꯕꯤꯂꯤꯇꯤ ꯑꯃꯁꯨꯡ ꯗꯣꯀꯨꯃꯦꯟꯇꯦꯁꯟꯒꯤ ꯃꯔꯣꯡ ꯅꯤꯡꯊꯤꯅꯕꯥ ꯅꯤꯑꯔꯁ꯭ꯠ ꯕ꯭ꯔꯥꯟꯆꯗꯥ ꯆꯠꯂꯨ꯫`,

  LOAN_EMI:`ꯅꯪꯒꯤ EMI ꯑꯃꯁꯨꯡ due date ꯑꯁꯤ ꯅꯪꯒꯤ loan accountꯒꯤ ꯃꯇꯨꯡ ꯏꯟꯅꯥ ꯂꯩ꯫ ꯃꯁꯤꯒꯤ ꯗꯦꯃꯣꯅꯥ ꯃꯁꯤꯡ ꯑꯃꯥ ꯈꯛ ꯁꯦꯝꯕꯥ ꯇꯧꯗꯦ; ꯑꯣꯐꯤꯁꯤꯌꯦꯜ loan statement/appꯇꯥ ꯌꯦꯡꯉꯨ꯫`,
  
  MOBILE_BANKING:`ꯃꯣꯕꯥꯏꯂꯤ/ꯅꯦꯠ ꯕꯦꯡꯀꯤꯡꯒꯤꯗꯃꯛ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯕꯦꯡꯛ ꯑꯦꯞ ꯅꯠꯠ꯭ꯔꯒꯥ ꯋꯦꯕꯁꯥꯏꯠ ꯈꯛꯇꯥ ꯁꯤꯖꯤꯟꯅꯧ꯫ ꯃꯥꯟꯅꯗꯕꯥ ꯂꯤꯡꯛꯇꯥ ꯂꯣꯒꯤꯟ ꯗꯦꯇꯥ ꯄꯤꯗꯣꯏ꯫`,
  
  PASSWORD:`ꯄꯥꯁꯋꯔꯗ ꯅꯤꯡꯊꯤꯅꯔꯕꯗꯤ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ password-reset ꯄ꯭ꯔꯣꯁꯦꯁ ꯁꯤꯖꯤꯟꯅꯧ꯫ ꯄꯥꯁꯋꯔꯗ, OTP, PIN ꯅꯠꯠ꯭ꯔꯒꯥ CVV ꯑꯃꯇꯥ ꯑꯃꯒꯥ ꯁꯦꯌꯥꯔ ꯇꯧꯗꯣꯏ꯫`,
  
  FRAUD:`ꯑꯣꯟꯗꯔꯤ ꯇꯧꯗꯕꯥ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟ ꯑꯃꯥ ꯎꯠꯂꯕꯗꯤ ꯁꯝꯕꯟꯗꯤꯠ ꯀꯥꯔꯗ/ꯑꯀꯥꯎꯟꯇ ꯑꯗꯨ ꯃꯇꯝ ꯁꯥꯡꯅꯥ ꯁꯦꯐ ꯇꯧꯕꯤꯌꯨ, ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯕꯦꯡꯛ ꯆꯦꯅꯦꯜꯗꯥ ꯔꯤꯄꯣꯔꯠ ꯇꯧꯕꯤꯌꯨ ꯑꯃꯁꯨꯡ ꯇ꯭ꯔꯥꯟꯖꯦꯛꯁꯟꯒꯤ ꯗꯦꯇꯥ ꯊꯥꯛꯂꯣꯏꯅꯥ ꯂꯥꯛꯄꯥ ꯇꯧꯉꯨ꯫ OTP ꯅꯠꯠ꯭ꯔꯒꯥ PIN ꯑꯃꯇꯥ ꯑꯃꯒꯥ ꯁꯦꯌꯥꯔ ꯇꯧꯗꯣꯏ꯫`,
  
  COMPLAINT:`ꯀꯝꯄ꯭ꯂꯦꯟꯇ ꯑꯃꯥ ꯂꯣꯏꯅꯥ ꯇꯧꯅꯕꯥ ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯕꯦꯡꯛꯀꯤ grievance/customer-care ꯆꯦꯅꯦꯜ ꯅꯠꯠ꯭ꯔꯒꯥ ꯕ꯭ꯔꯥꯟꯆ ꯁꯤꯖꯤꯟꯅꯧ꯫ ꯀꯝꯄ꯭ꯂꯦꯟꯠ/reference ꯅꯝꯕꯔ ꯊꯥꯛꯂꯣꯏꯅꯥ ꯂꯥꯛꯄꯥ ꯇꯧꯉꯨ꯫`,
  
  ACCOUNT_STATUS:`ꯗꯦꯃꯣ ꯑꯀꯥꯎꯟꯇꯀꯤ status Active ꯑꯣꯏ꯫ ꯅꯪꯒꯤ ꯔꯤꯌꯦꯜ ꯑꯀꯥꯎꯟꯇꯀꯤ status ꯑꯣꯐꯤꯁꯤꯌꯦꯜ ꯕꯦꯡꯀꯤꯡ ꯆꯦꯅꯦꯜꯗꯥ ꯌꯦꯡꯉꯨ꯫`,
  
  BANK_DETAILS:`ꯃꯁꯤꯒꯤ ꯄ꯭ꯔꯣꯇꯣꯇꯥꯏꯞꯅꯥ SBI voice-banking ꯒꯤ ꯑꯀꯥꯎꯟꯇ, ꯄꯦꯃꯦꯟꯇ, ꯀꯥꯔꯗ, KYC, ꯕ꯭ꯔꯥꯟꯆ ꯑꯃꯁꯨꯡ ꯀꯁ꯭ꯇꯃꯔ ꯁꯦꯐꯇꯤꯒꯥ ꯃꯔꯤ ꯂꯩꯅꯕꯥ use cases ꯎꯠꯂꯤ꯫`,
  
  HELP:`ꯅꯪꯅꯥ balance, account number, mini statement, branch/ATM, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud ꯑꯃꯁꯨꯡ complaint ꯒꯤ ꯃꯔꯣꯡꯗꯥ ꯑꯥꯗꯨꯕꯥ ꯍꯥꯡꯅꯥ ꯁꯣꯡꯕꯥ ꯌꯥꯏ꯫`,
  
  UNKNOWN_INTENT:`ꯑꯩꯅꯥ ꯅꯪꯒꯤ ꯍꯥꯡꯗꯣꯛꯄꯥ ꯄꯨꯝꯅꯃꯛ ꯈꯪꯗꯦ꯫ ꯁꯥꯔꯜ ꯋꯥꯍꯪꯗꯥ ꯑꯃꯨꯛ ꯍꯥꯡꯗꯣꯛꯂꯨ, ꯃꯈꯥꯗꯥ “ꯑꯩꯒꯤ balance ꯀꯌꯥ ꯂꯩꯕ꯭ꯔꯥ?”, “ꯑꯩꯒꯤ UPI payment pending ꯑꯣꯏꯔꯤ”, “ꯑꯩꯒꯤ card ꯅꯣꯡꯃꯥ ꯂꯥꯛꯂꯦ” ꯅꯠꯠ꯭ꯔꯒꯥ “ꯅꯤꯑꯔ ATM ꯀꯔꯤꯗꯥ ꯂꯩꯕ꯭ꯔꯥ?” ꯍꯥꯌꯅꯥ ꯍꯥꯡꯗꯣꯛꯂꯨ꯫`
},
  ne: {
  CHECK_BALANCE: `तपाईंको डेमो बचत खातामा उपलब्ध मौज्दात ₹12,500 छ। यो प्रोटोटाइपका लागि मात्र प्रयोग गरिएको नमुना डेटा हो।`,
  CREDIT_CARD_APPLICATION: `क्रेडिट कार्डका लागि आवेदन दिन, तपाईं YONO एप वा इन्टरनेट बैंकिङमार्फत अनलाइन आवेदन दिन सक्नुहुन्छ। वैकल्पिक रूपमा, आफ्नो आम्दानी र परिचय प्रमाणपत्रसहित नजिकको शाखामा जान सक्नुहुन्छ।`,
  DEBIT_CARD_APPLICATION: `नयाँ डेबिट कार्डका लागि आवेदन दिन YONO एप वा इन्टरनेट बैंकिङमा लगइन गरी 'Card Services' मा गएर अनुरोध पठाउन सक्नुहुन्छ। तपाईं आफ्नो गृह शाखामा गएर पनि आवेदन दिन सक्नुहुन्छ।`,

  ACCOUNT_NUMBER: `तपाईंको डेमो खाताको अन्तिम चार अंक 1234 हुन्। सुरक्षाका लागि पूरा खाता नम्बर बताइँदैन।`,
  MINI_STATEMENT: `हालैका कारोबारहरू: 14 अगस्ट ₹5,000 नगद जम्मा, 12 अगस्ट ₹500 UPI भुक्तानी, र 10 अगस्ट ₹2,000 ATM निकासी।`,
  BANK_TIMINGS: `यस डेमोका लागि शाखाको समय बिहान 10 बजेदेखि बेलुका 4 बजेसम्म हो। बिदाका दिनमा समय फरक हुन सक्छ।`,
  NEARBY_BRANCH: `यस प्रोटोटाइप डेमोमा तपाईंको नजिकको शाखा Civil Lines, Prayagraj देखाइएको छ। वास्तविक दूरी र प्रत्यक्ष ट्र्याकिङका लागि नक्सा API र स्थान अनुमति आवश्यक हुन्छ।`,

  DEBIT_CARD_DOCUMENTS: `सामान्यतया, तपाईंको बैंक खाता पूर्ण रूपमा KYC अद्यावधिक भएको छ भने डेबिट कार्डका लागि छुट्टै कागजात आवश्यक पर्दैन। नयाँ खाताका लागि सामान्य परिचय प्रमाण (आधार, PAN) र ठेगाना प्रमाण पर्याप्त हुन्छ।`,
  KYC_DOCUMENTS: `KYC प्रमाणीकरण पूरा गर्न वैध परिचय प्रमाण (जस्तै आधार कार्ड, PAN, मतदाता परिचयपत्र वा पासपोर्ट) र हालको ठेगाना प्रमाण आवश्यक हुन्छ। कृपया यी मूल कागजात र तिनका प्रतिलिपिसहित नजिकको शाखामा जानुहोस्।`,

  ATM: `डेमोमा Civil Lines, Prayagraj मा रहेको SBI ATM देखाइएको छ। वास्तविक ATM खोज्न स्थान अनुमति आवश्यक हुन्छ।`,
  IFSC: `प्रोटोटाइपमा डेमो IFSC SBIN0000000 प्रयोग गरिएको छ। वास्तविक रकम स्थानान्तरणका लागि सधैं आफ्नो शाखाको आधिकारिक IFSC प्रयोग गर्नुहोस्।`,
  ACCOUNT_TYPE: `यस प्रोटोटाइपमा डेमो बचत खाता प्रयोग गरिएको छ।`,
  ACCOUNT_OPENING: `नयाँ खाता खोल्न वैध परिचय प्रमाण (जस्तै आधार कार्ड, PAN वा पासपोर्ट) र हालको ठेगाना प्रमाण आवश्यक हुन्छ। कृपया मूल कागजात र तिनका प्रतिलिपिसहित नजिकको शाखामा जानुहोस्।`,
  HOLIDAY_BANK: `SBI बैंकका शाखाहरू सबै आइतबार र प्रत्येक महिनाको दोस्रो तथा चौथो शनिबार बन्द हुन्छन्। सार्वजनिक, राष्ट्रिय र क्षेत्रीय राजपत्रित बिदाहरूको पूर्ण सूचीका लागि SBI को आधिकारिक 'Holiday Calendar' हेर्नुहोस्, किनकि चाडपर्वका मितिहरू राज्यअनुसार फरक हुन सक्छन्।`,

  MAX_BALANCE: `हरेक SBI खाताका लागि एउटै सार्वभौमिक अधिकतम मौज्दात हुँदैन। यो खाता प्रकार र त्यसका सर्तहरूमा निर्भर गर्छ। भ्वाइस असिस्टेन्टबाट दिइएको निश्चित रकममा भर नपर्नुहोस्।`,
  MINIMUM_BALANCE: `न्यूनतम मौज्दातका नियमहरू खाता प्रकारअनुसार फरक हुन्छन्। आफ्नो बचत खाताको आधिकारिक सर्तहरू जाँच गर्नुहोस्।`,
  UPI_FAILED: `यदि UPI भुक्तानी असफल भयो भने, पहिले कारोबारको स्थिति र तपाईंको खाताबाट रकम काटिएको छ कि छैन जाँच गर्नुहोस्। कारोबार ID सुरक्षित राख्नुहोस् र आवश्यक परे आधिकारिक UPI वा बैंक च्यानलमार्फत गुनासो गर्नुहोस्।`,
  UPI_PENDING: `यदि UPI भुक्तानी पेन्डिङमा छ भने तुरुन्तै फेरि भुक्तानी नगर्नुहोस्। कारोबारको स्थिति जाँच गर्नुहोस् र स्थिति स्पष्ट भएपछि लाभार्थीको विवरण पुष्टि गर्नुहोस्।`,

  CREDIT_CARD_DOCUMENTS: `क्रेडिट कार्ड प्राप्त गर्न परिचय प्रमाण (PAN कार्ड, आधार कार्ड), हालको ठेगाना प्रमाण र आम्दानी प्रमाण (जस्तै पछिल्ला 3 महिनाका तलब पर्ची, बैंक स्टेटमेन्ट वा पछिल्लो ITR) आवश्यक पर्न सक्छ।`,
  LOAN_DOCUMENTS: `ऋण आवेदनका लागि सामान्यतया परिचय प्रमाण (आधार, PAN), ठेगाना प्रमाण, पछिल्ला 6 महिनाको बैंक स्टेटमेन्ट र आम्दानी प्रमाण (जस्तै तलब पर्ची, Form 16 वा ITR) आवश्यक हुन्छ। वास्तविक कागजातको सूची ऋणको प्रकारमा निर्भर गर्छ।`,

  UPI_NOT_RECEIVED: `तपाईंको खाताबाट रकम काटिएको तर प्राप्तकर्ताले रकम नपाएको अवस्थामा कारोबार ID सुरक्षित राख्नुहोस् र आधिकारिक UPI एपमा विवाद वा गुनासो गर्ने विकल्प प्रयोग गर्नुहोस्।`,
  ATM_CASH_NOT_RECEIVED: `ATM ले नगद नदिएको तर खाताबाट रकम काटिएको अवस्थामा कारोबार ID वा रसिद सुरक्षित राख्नुहोस् र बैंकमा ATM विवाद दर्ता गर्नुहोस्।`,
  CARD_BLOCK: `तपाईंको डेबिट कार्ड हराएको वा चोरी भएको छ भने आधिकारिक बैंक च्यानलमार्फत तुरुन्तै कार्ड ब्लक वा हटलाइन गर्नुहोस् र प्रतिस्थापन कार्डको अनुरोध गर्नुहोस्।`,
  PIN: `यदि तपाईंले PIN बिर्सनुभएको छ भने आधिकारिक ATM, मोबाइल वा इन्टरनेट बैंकिङमार्फत PIN रिसेट गर्ने प्रक्रिया प्रयोग गर्नुहोस्। आफ्नो PIN कसैलाई पनि नदिनुहोस्।`,
  KYC: `KYC पूरा गर्न वा अद्यावधिक गर्न वैध परिचय र ठेगाना प्रमाणसहित नजिकको SBI शाखामा जानुहोस्। सुरक्षाका लागि आफ्नो OTP वा PIN कसैलाई पनि नदिनुहोस्।`,

  NOMINEE: `नामिनी थप्न वा परिवर्तन गर्न बैंकको आधिकारिक प्रक्रिया वा शाखा प्रयोग गर्नुहोस्।`,
  CHEQUE: `तपाईं आधिकारिक बैंकिङ च्यानलमार्फत चेकबुकको अनुरोध गर्न सक्नुहुन्छ। चेकमा OTP, PIN वा लगइन विवरण कहिल्यै नलेख्नुहोस्।`,
  CASH_DEPOSIT: `नगद जम्मा गर्न समर्थित शाखा काउन्टर वा नगद जम्मा गर्ने मेसिन प्रयोग गर्नुहोस् र रसिद सुरक्षित राख्नुहोस्।`,
  CASH_WITHDRAWAL: `तपाईं ATM वा शाखाबाट नगद निकाल्न सक्नुहुन्छ। आफ्नो PIN कसैलाई नदिनुहोस् र कारोबारको रसिद सुरक्षित राख्नुहोस्।`,
  CARD_LIMIT: `डेबिट कार्ड र ATM का सीमाहरू कार्ड वा खाता प्रकारअनुसार फरक हुन्छन्। आफ्नो आधिकारिक कार्ड सीमा जाँच गर्नुहोस्; प्रोटोटाइपले एउटै सार्वभौमिक सीमा मान्दैन।`,
  TRANSFER_LIMIT: `UPI र रकम स्थानान्तरणका सीमाहरू बैंक, खाता र भुक्तानी विधिअनुसार फरक हुन सक्छन्। रकम स्थानान्तरण गर्नुअघि आफ्नो आधिकारिक एपमा हालको सीमा जाँच गर्नुहोस्।`,
  CHARGES: `बैंक शुल्क सेवा र खाता प्रकारमा निर्भर गर्छ। कुनै शुल्क रकममा भर पर्नुअघि हालको आधिकारिक शुल्क तालिका जाँच गर्नुहोस्।`,
  INTEREST: `बचत र FD का ब्याजदरहरू उत्पादनअनुसार फरक हुन्छन् र परिवर्तन हुन सक्छन्। निर्णय गर्नुअघि हालको आधिकारिक ब्याजदर जाँच गर्नुहोस्।`,
  FD: `Fixed Deposit ले निश्चित अवधिका लागि पैसा राख्छ र ब्याज प्रदान गर्छ। ब्याजदर र समयअघि निकासीका नियमहरू उत्पादनअनुसार फरक हुन्छन्।`,
  LOAN: `तपाईं YONO एप वा इन्टरनेट बैंकिङमार्फत Home Loan, Personal Loan, Car Loan वा Education Loan का लागि अनलाइन आवेदन दिन सक्नुहुन्छ। आफ्नो योग्यता र आवश्यक कागजातबारे विस्तृत जानकारीका लागि नजिकको शाखामा जानुहोस्।`,

  LOAN_EMI: `तपाईंको EMI र भुक्तानी मिति ऋण खातामा निर्भर गर्छ। यो डेमोले निश्चित EMI अनुमान गर्दैन; आधिकारिक ऋण स्टेटमेन्ट वा एपमा जाँच गर्नुहोस्।`,
  MOBILE_BANKING: `मोबाइल वा नेट बैंकिङका लागि आधिकारिक बैंक एप वा वेबसाइट मात्र प्रयोग गर्नुहोस्। अपरिचित लिंकमा लगइन विवरण नहाल्नुहोस्।`,
  PASSWORD: `पासवर्ड बिर्सनुभएको छ भने आधिकारिक पासवर्ड रिसेट प्रक्रिया प्रयोग गर्नुहोस्। आफ्नो पासवर्ड, OTP, PIN वा CVV कसैलाई पनि नदिनुहोस्।`,
  FRAUD: `अनधिकृत कारोबार भएको अवस्थामा प्रभावित कार्ड वा खाता तुरुन्त सुरक्षित गर्नुहोस्, आधिकारिक बैंक च्यानलमार्फत रिपोर्ट गर्नुहोस् र कारोबारका विवरण सुरक्षित राख्नुहोस्। OTP वा PIN कसैलाई पनि नदिनुहोस्।`,
  COMPLAINT: `गुनासो दर्ता गर्न आधिकारिक बैंक गुनासो वा ग्राहक सेवा च्यानल अथवा शाखा प्रयोग गर्नुहोस्। गुनासो वा सन्दर्भ नम्बर सुरक्षित राख्नुहोस्।`,
  ACCOUNT_STATUS: `डेमो खाताको स्थिति Active छ। वास्तविक खाताको स्थिति आधिकारिक बैंकिङ च्यानलमार्फत जाँच गर्नुहोस्।`,
  BANK_DETAILS: `यस प्रोटोटाइपले खाता, भुक्तानी, कार्ड, KYC, शाखा र ग्राहक सुरक्षासम्बन्धी SBI भ्वाइस-बैंकिङ प्रयोगका उदाहरणहरू देखाउँछ।`,
  HELP: `तपाईं ब्यालेन्स, खाता नम्बर, मिनी स्टेटमेन्ट, शाखा/ATM, IFSC, बैंक समय, न्यूनतम/अधिकतम मौज्दात, UPI असफल/पेन्डिङ, हराएको कार्ड, PIN, KYC, नामिनी, चेक, नगद जम्मा/निकासी, सीमा, शुल्क, ब्याज, FD, ऋण, EMI, मोबाइल बैंकिङ, पासवर्ड, ठगी र गुनासोबारे सोध्न सक्नुहुन्छ।`,
  UNKNOWN_INTENT: `मैले तपाईंको प्रश्न पूर्ण रूपमा बुझ्न सकिनँ। “मेरो ब्यालेन्स कति छ?”, “मेरो UPI भुक्तानी पेन्डिङमा छ”, “मेरो कार्ड हराएको छ” वा “नजिकको ATM कहाँ छ?” जस्ता सरल शब्दमा सोध्नुहोस्।`
},
  or: {
  CHECK_BALANCE: `ଆପଣଙ୍କ ଡେମୋ ସେଭିଂସ୍ ଆକାଉଣ୍ଟର ଉପଲବ୍ଧ ବାଲାନ୍ସ ₹12,500। ଏହା କେବଳ ପ୍ରୋଟୋଟାଇପ୍ ପାଇଁ ମକ୍ ଡାଟା।`,
  CREDIT_CARD_APPLICATION: `କ୍ରେଡିଟ୍ କାର୍ଡ ପାଇଁ ଆବେଦନ କରିବାକୁ YONO ଆପ୍ କିମ୍ବା ଇଣ୍ଟରନେଟ୍ ବ୍ୟାଙ୍କିଂ ମାଧ୍ୟମରେ ଅନଲାଇନ୍ ଆବେଦନ କରିପାରିବେ। ବିକଳ୍ପ ଭାବେ ଆୟ ଓ ପରିଚୟ ପ୍ରମାଣପତ୍ର ସହିତ ନିକଟସ୍ଥ ଶାଖାକୁ ଯାଇପାରିବେ।`,
  DEBIT_CARD_APPLICATION: `ନୂଆ ଡେବିଟ୍ କାର୍ଡ ପାଇଁ YONO ଆପ୍ କିମ୍ବା ଇଣ୍ଟରନେଟ୍ ବ୍ୟାଙ୍କିଂରେ ଲଗଇନ୍ କରି 'Card Services' ରେ ଯାଇ ଅନୁରୋଧ କରିପାରିବେ। ଆପଣ ନିଜ ହୋମ୍ ଶାଖାକୁ ଯାଇ ମଧ୍ୟ ଆବେଦନ କରିପାରିବେ।`,

  ACCOUNT_NUMBER: `ଆପଣଙ୍କ ଡେମୋ ଆକାଉଣ୍ଟର ଶେଷ ଚାରିଟି ଅଙ୍କ 1234। ସୁରକ୍ଷା ପାଇଁ ସମ୍ପୂର୍ଣ୍ଣ ଆକାଉଣ୍ଟ ନମ୍ବର କୁହାଯାଏ ନାହିଁ।`,
  MINI_STATEMENT: `ସମ୍ପ୍ରତିର ଲେନଦେନ: 14 ଅଗଷ୍ଟ ₹5,000 ନଗଦ ଜମା, 12 ଅଗଷ୍ଟ ₹500 UPI ପେମେଣ୍ଟ ଏବଂ 10 ଅଗଷ୍ଟ ₹2,000 ATM ଉଠାଣ।`,
  BANK_TIMINGS: `ଏହି ଡେମୋ ପାଇଁ ଶାଖାର ସମୟ ସକାଳ 10ଟାରୁ ସନ୍ଧ୍ୟା 4ଟା ପର୍ଯ୍ୟନ୍ତ। ଛୁଟିଦିନରେ ସମୟ ଭିନ୍ନ ହୋଇପାରେ।`,
  NEARBY_BRANCH: `ଏହି ପ୍ରୋଟୋଟାଇପ୍ ଡେମୋରେ ଆପଣଙ୍କ ନିକଟସ୍ଥ ଶାଖା Civil Lines, Prayagraj ଭାବେ ଦେଖାଯାଉଛି। ପ୍ରକୃତ ଦୂରତା ଏବଂ ଲାଇଭ୍ ଟ୍ରାକିଂ ପାଇଁ ମ୍ୟାପ୍ API ଏବଂ ଲୋକେସନ୍ ଅନୁମତି ଆବଶ୍ୟକ।`,

  DEBIT_CARD_DOCUMENTS: `ସାଧାରଣତଃ ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ଆକାଉଣ୍ଟର KYC ସମ୍ପୂର୍ଣ୍ଣ ଅପଡେଟ୍ ଥିଲେ ଡେବିଟ୍ କାର୍ଡ ପାଇଁ ଅଲଗା ଦଲିଲ ଆବଶ୍ୟକ ହୁଏ ନାହିଁ। ନୂଆ ଆକାଉଣ୍ଟ ପାଇଁ ସାଧାରଣ ପରିଚୟ ପ୍ରମାଣ (ଆଧାର, PAN) ଏବଂ ଠିକଣା ପ୍ରମାଣ ପର୍ଯ୍ୟାପ୍ତ।`,
  KYC_DOCUMENTS: `KYC ଯାଞ୍ଚ ସମ୍ପୂର୍ଣ୍ଣ କରିବା ପାଇଁ ବୈଧ ପରିଚୟ ପ୍ରମାଣ (ଯେପରିକି ଆଧାର କାର୍ଡ, PAN, ଭୋଟର୍ ID କିମ୍ବା ପାସପୋର୍ଟ) ଏବଂ ବର୍ତ୍ତମାନର ଠିକଣା ପ୍ରମାଣ ଆବଶ୍ୟକ। ଦୟାକରି ମୂଳ ଦଲିଲ ଏବଂ ତାହାର ନକଲ ସହିତ ନିକଟସ୍ଥ ଶାଖାକୁ ଯାଆନ୍ତୁ।`,

  ATM: `ଡେମୋରେ Civil Lines, Prayagraj ରେ ଥିବା SBI ATM ଦେଖାଯାଉଛି। ପ୍ରକୃତ ATM ଖୋଜିବା ପାଇଁ ଲୋକେସନ୍ ଅନୁମତି ଆବଶ୍ୟକ।`,
  IFSC: `ପ୍ରୋଟୋଟାଇପ୍ ରେ ଡେମୋ IFSC SBIN0000000 ବ୍ୟବହାର କରାଯାଇଛି। ପ୍ରକୃତ ଟ୍ରାନ୍ସଫର୍ ପାଇଁ ସର୍ବଦା ନିଜ ଶାଖାର ଅଧିକୃତ IFSC ବ୍ୟବହାର କରନ୍ତୁ।`,
  ACCOUNT_TYPE: `ଏହି ପ୍ରୋଟୋଟାଇପ୍ ରେ ଡେମୋ ସେଭିଂସ୍ ଆକାଉଣ୍ଟ ବ୍ୟବହାର କରାଯାଇଛି।`,
  ACCOUNT_OPENING: `ନୂଆ ଆକାଉଣ୍ଟ ଖୋଲିବା ପାଇଁ ବୈଧ ପରିଚୟ ପ୍ରମାଣ (ଯେପରିକି ଆଧାର କାର୍ଡ, PAN କିମ୍ବା ପାସପୋର୍ଟ) ଏବଂ ବର୍ତ୍ତମାନର ଠିକଣା ପ୍ରମାଣ ଆବଶ୍ୟକ। ଦୟାକରି ମୂଳ ଦଲିଲ ଏବଂ ତାହାର ନକଲ ସହିତ ନିକଟସ୍ଥ ଶାଖାକୁ ଯାଆନ୍ତୁ।`,
  HOLIDAY_BANK: `SBI ବ୍ୟାଙ୍କ ଶାଖାଗୁଡ଼ିକ ସମସ୍ତ ରବିବାର ଏବଂ ପ୍ରତ୍ୟେକ ମାସର ଦ୍ୱିତୀୟ ଓ ଚତୁର୍ଥ ଶନିବାର ବନ୍ଦ ରହେ। ସାର୍ବଜନୀନ, ଜାତୀୟ ଏବଂ ଆଞ୍ଚଳିକ ଛୁଟିର ସମ୍ପୂର୍ଣ୍ଣ ତାଲିକା ପାଇଁ SBI ର ଅଧିକୃତ 'Holiday Calendar' ଯାଞ୍ଚ କରନ୍ତୁ। ପର୍ବପର୍ବାଣୀର ତାରିଖ ରାଜ୍ୟ ଅନୁସାରେ ଭିନ୍ନ ହୋଇପାରେ।`,

  MAX_BALANCE: `ପ୍ରତ୍ୟେକ SBI ଆକାଉଣ୍ଟ ପାଇଁ ଗୋଟିଏ ସାଧାରଣ ସର୍ବାଧିକ ବାଲାନ୍ସ ନାହିଁ। ଏହା ଆକାଉଣ୍ଟର ପ୍ରକାର ଏବଂ ତାହାର ନିୟମ ଉପରେ ନିର୍ଭର କରେ। ଭଏସ୍ ଆସିଷ୍ଟାଣ୍ଟର ଏକ ନିର୍ଦ୍ଦିଷ୍ଟ ରାଶି ଉପରେ ନିର୍ଭର କରନ୍ତୁ ନାହିଁ।`,
  MINIMUM_BALANCE: `ସର୍ବନିମ୍ନ ବାଲାନ୍ସ ନିୟମ ଆକାଉଣ୍ଟର ପ୍ରକାର ଉପରେ ନିର୍ଭର କରେ। ନିଜ ସେଭିଂସ୍ ପ୍ରଡକ୍ଟର ଅଧିକୃତ ନିୟମ ଯାଞ୍ଚ କରନ୍ତୁ।`,
  UPI_FAILED: `ଯଦି UPI ପେମେଣ୍ଟ ବିଫଳ ହୋଇଛି, ପ୍ରଥମେ ଟ୍ରାନ୍ଜାକ୍ସନ୍ ସ୍ଥିତି ଏବଂ ଆକାଉଣ୍ଟରୁ ଟଙ୍କା କଟିଛି କି ନାହିଁ ଯାଞ୍ଚ କରନ୍ତୁ। ଟ୍ରାନ୍ଜାକ୍ସନ୍ ID ରଖନ୍ତୁ ଏବଂ ଆବଶ୍ୟକ ହେଲେ ଅଧିକୃତ UPI କିମ୍ବା ବ୍ୟାଙ୍କ ଚ୍ୟାନେଲ୍ ମାଧ୍ୟମରେ ଅଭିଯୋଗ କରନ୍ତୁ।`,
  UPI_PENDING: `ଯଦି UPI ପେମେଣ୍ଟ ପେଣ୍ଡିଂ ଅଛି, ତୁରନ୍ତ ପୁଣି ପେମେଣ୍ଟ କରନ୍ତୁ ନାହିଁ। ଟ୍ରାନ୍ଜାକ୍ସନ୍ ସ୍ଥିତି ଯାଞ୍ଚ କରନ୍ତୁ ଏବଂ ସ୍ଥିତି ସ୍ପଷ୍ଟ ହେବା ପରେ ଲାଭାର୍ଥୀଙ୍କୁ ଯାଞ୍ଚ କରନ୍ତୁ।`,

  CREDIT_CARD_DOCUMENTS: `କ୍ରେଡିଟ୍ କାର୍ଡ ପାଇଁ ପରିଚୟ ପ୍ରମାଣ (PAN କାର୍ଡ, ଆଧାର କାର୍ଡ), ବର୍ତ୍ତମାନର ଠିକଣା ପ୍ରମାଣ ଏବଂ ଆୟ ପ୍ରମାଣ (ଯେପରିକି ଗତ 3 ମାସର ଦରମା ସ୍ଲିପ୍, ବ୍ୟାଙ୍କ ଷ୍ଟେଟମେଣ୍ଟ କିମ୍ବା ସର୍ବଶେଷ ITR) ଆବଶ୍ୟକ ହୋଇପାରେ।`,
  LOAN_DOCUMENTS: `ଋଣ ଆବେଦନ ପାଇଁ ସାଧାରଣତଃ ପରିଚୟ ପ୍ରମାଣ (ଆଧାର, PAN), ଠିକଣା ପ୍ରମାଣ, ଗତ 6 ମାସର ବ୍ୟାଙ୍କ ଷ୍ଟେଟମେଣ୍ଟ ଏବଂ ଆୟ ପ୍ରମାଣ (ଯେପରିକି ଦରମା ସ୍ଲିପ୍, Form 16 କିମ୍ବା ITR) ଆବଶ୍ୟକ। ନିର୍ଦ୍ଦିଷ୍ଟ ଦଲିଲ ତାଲିକା ଋଣର ପ୍ରକାର ଉପରେ ନିର୍ଭର କରେ।`,

  UPI_NOT_RECEIVED: `ଆପଣଙ୍କ ଆକାଉଣ୍ଟରୁ ଟଙ୍କା କଟିଥିଲେ ମଧ୍ୟ ଗ୍ରହୀତା ଟଙ୍କା ପାଇନଥିଲେ, ଟ୍ରାନ୍ଜାକ୍ସନ୍ ID ରଖନ୍ତୁ ଏବଂ ଅଧିକୃତ UPI ଆପ୍ ରେ dispute କିମ୍ବା complaint ବିକଳ୍ପ ବ୍ୟବହାର କରନ୍ତୁ।`,
  ATM_CASH_NOT_RECEIVED: `ATM ରୁ ଟଙ୍କା ବାହାରିନଥିଲେ କିନ୍ତୁ ଆକାଉଣ୍ଟରୁ ଟଙ୍କା କଟିଥିଲେ, ଟ୍ରାନ୍ଜାକ୍ସନ୍ ID କିମ୍ବା ରସିଦ ରଖନ୍ତୁ ଏବଂ ବ୍ୟାଙ୍କରେ ATM dispute ଦାଖଲ କରନ୍ତୁ।`,
  CARD_BLOCK: `ଡେବିଟ୍ କାର୍ଡ ହଜିଗଲେ କିମ୍ବା ଚୋରି ହୋଇଥିଲେ, ଅଧିକୃତ ବ୍ୟାଙ୍କ ଚ୍ୟାନେଲ୍ ମାଧ୍ୟମରେ ତୁରନ୍ତ କାର୍ଡ ବ୍ଲକ୍ କିମ୍ବା hotlist କରନ୍ତୁ ଏବଂ ନୂଆ କାର୍ଡ ପାଇଁ ଅନୁରୋଧ କରନ୍ତୁ।`,
  PIN: `ଯଦି PIN ଭୁଲିଯାଇଛନ୍ତି, ଅଧିକୃତ ATM, ମୋବାଇଲ୍ କିମ୍ବା ଇଣ୍ଟରନେଟ୍ ବ୍ୟାଙ୍କିଂ reset ପ୍ରକ୍ରିୟା ବ୍ୟବହାର କରନ୍ତୁ। ନିଜ PIN କାହାକୁ ମଧ୍ୟ ଦିଅନ୍ତୁ ନାହିଁ।`,
  KYC: `KYC ସମ୍ପୂର୍ଣ୍ଣ କିମ୍ବା ଅପଡେଟ୍ କରିବା ପାଇଁ ବୈଧ ପରିଚୟ ଏବଂ ଠିକଣା ପ୍ରମାଣ ସହିତ ନିକଟସ୍ଥ SBI ଶାଖାକୁ ଯାଆନ୍ତୁ। ସୁରକ୍ଷା ପାଇଁ OTP କିମ୍ବା PIN କାହାକୁ ମଧ୍ୟ ଦିଅନ୍ତୁ ନାହିଁ।`,

  NOMINEE: `ନୋମିନି ଯୋଡ଼ିବା କିମ୍ବା ପରିବର୍ତ୍ତନ କରିବା ପାଇଁ ବ୍ୟାଙ୍କର ଅଧିକୃତ ପ୍ରକ୍ରିୟା କିମ୍ବା ଶାଖା ବ୍ୟବହାର କରନ୍ତୁ।`,
  CHEQUE: `ଅଧିକୃତ ବ୍ୟାଙ୍କିଂ ଚ୍ୟାନେଲ୍ ମାଧ୍ୟମରେ ଚେକ୍ ବୁକ୍ ପାଇଁ ଅନୁରୋଧ କରିପାରିବେ। ଚେକ୍ ଉପରେ OTP, PIN କିମ୍ବା ଲଗଇନ୍ ବିବରଣୀ କେବେ ଲେଖନ୍ତୁ ନାହିଁ।`,
  CASH_DEPOSIT: `ନଗଦ ଜମା ପାଇଁ ଅନୁମୋଦିତ ଶାଖା କାଉଣ୍ଟର କିମ୍ବା cash-deposit machine ବ୍ୟବହାର କରନ୍ତୁ ଏବଂ ରସିଦ ରଖନ୍ତୁ।`,
  CASH_WITHDRAWAL: `ATM କିମ୍ବା ଶାଖାରୁ ନଗଦ ଉଠାଇପାରିବେ। ନିଜ PIN କାହାକୁ ମଧ୍ୟ ଦିଅନ୍ତୁ ନାହିଁ ଏବଂ ଟ୍ରାନ୍ଜାକ୍ସନ୍ ରସିଦ ରଖନ୍ତୁ।`,
  CARD_LIMIT: `ଡେବିଟ୍ କାର୍ଡ ଏବଂ ATM ସୀମା କାର୍ଡ କିମ୍ବା ଆକାଉଣ୍ଟର ପ୍ରକାର ଉପରେ ନିର୍ଭର କରେ। ନିଜ ଅଧିକୃତ କାର୍ଡ ସୀମା ଯାଞ୍ଚ କରନ୍ତୁ; ପ୍ରୋଟୋଟାଇପ୍ କୌଣସି ଗୋଟିଏ ସାଧାରଣ ସୀମା ଧରିନାହିଁ।`,
  TRANSFER_LIMIT: `UPI ଏବଂ ଫଣ୍ଡ ଟ୍ରାନ୍ସଫର୍ ସୀମା ବ୍ୟାଙ୍କ, ଆକାଉଣ୍ଟ ଏବଂ ପେମେଣ୍ଟ ପ୍ରଣାଳୀ ଅନୁସାରେ ଭିନ୍ନ ହୋଇପାରେ। ଟ୍ରାନ୍ସଫର୍ ପୂର୍ବରୁ ଅଧିକୃତ ଆପ୍ ରେ ବର୍ତ୍ତମାନର ସୀମା ଯାଞ୍ଚ କରନ୍ତୁ।`,
  CHARGES: `ବ୍ୟାଙ୍କ ଚାର୍ଜ ସେବା ଏବଂ ଆକାଉଣ୍ଟ ପ୍ରକାର ଉପରେ ନିର୍ଭର କରେ। କୌଣସି ଫି ରାଶି ଉପରେ ନିର୍ଭର କରିବା ପୂର୍ବରୁ ବର୍ତ୍ତମାନର ଅଧିକୃତ ଚାର୍ଜ ତାଲିକା ଯାଞ୍ଚ କରନ୍ତୁ।`,
  INTEREST: `ସେଭିଂସ୍ ଏବଂ FD ସୁଧ ହାର ପ୍ରଡକ୍ଟ ଅନୁସାରେ ଭିନ୍ନ ହୁଏ ଏବଂ ବଦଳିପାରେ। ନିଷ୍ପତ୍ତି ନେବା ପୂର୍ବରୁ ବର୍ତ୍ତମାନର ଅଧିକୃତ ସୁଧ ହାର ଯାଞ୍ଚ କରନ୍ତୁ।`,
  FD: `Fixed Deposit ରେ ନିର୍ଦ୍ଦିଷ୍ଟ ସମୟ ପାଇଁ ଟଙ୍କା ରଖାଯାଏ ଏବଂ ସୁଧ ମିଳେ। ସୁଧ ହାର ଏବଂ ସମୟ ପୂର୍ବରୁ ଟଙ୍କା ଉଠାଣ ନିୟମ ପ୍ରଡକ୍ଟ ଅନୁସାରେ ଭିନ୍ନ ହୁଏ।`,
  LOAN: `YONO ଆପ୍ କିମ୍ବା ଇଣ୍ଟରନେଟ୍ ବ୍ୟାଙ୍କିଂ ମାଧ୍ୟମରେ Home Loan, Personal Loan, Car Loan କିମ୍ବା Education Loan ପାଇଁ ଅନଲାଇନ୍ ଆବେଦନ କରିପାରିବେ। ଯୋଗ୍ୟତା ଏବଂ ଆବଶ୍ୟକ ଦଲିଲ ବିଷୟରେ ଜାଣିବା ପାଇଁ ନିକଟସ୍ଥ ଶାଖାକୁ ଯାଆନ୍ତୁ।`,

  LOAN_EMI: `ଆପଣଙ୍କ EMI ଏବଂ due date ଆପଣଙ୍କ ଋଣ ଖାତା ଉପରେ ନିର୍ଭର କରେ। ଏହି ଡେମୋ ନିର୍ଦ୍ଦିଷ୍ଟ EMI ଅନୁମାନ କରେ ନାହିଁ; ଅଧିକୃତ ଋଣ ଷ୍ଟେଟମେଣ୍ଟ କିମ୍ବା ଆପ୍ ରେ ଯାଞ୍ଚ କରନ୍ତୁ।`,
  MOBILE_BANKING: `ମୋବାଇଲ୍ କିମ୍ବା ନେଟ୍ ବ୍ୟାଙ୍କିଂ ପାଇଁ କେବଳ ଅଧିକୃତ ବ୍ୟାଙ୍କ ଆପ୍ କିମ୍ବା ୱେବସାଇଟ୍ ବ୍ୟବହାର କରନ୍ତୁ। ଅଜଣା ଲିଙ୍କରେ ଲଗଇନ୍ ବିବରଣୀ ଦିଅନ୍ତୁ ନାହିଁ।`,
  PASSWORD: `ପାସୱାର୍ଡ ଭୁଲିଗଲେ ଅଧିକୃତ password-reset ପ୍ରକ୍ରିୟା ବ୍ୟବହାର କରନ୍ତୁ। ନିଜ ପାସୱାର୍ଡ, OTP, PIN କିମ୍ବା CVV କାହାକୁ ମଧ୍ୟ ଦିଅନ୍ତୁ ନାହିଁ।`,
  FRAUD: `ଅନଧିକୃତ ଟ୍ରାନ୍ଜାକ୍ସନ୍ ହେଲେ ପ୍ରଭାବିତ କାର୍ଡ କିମ୍ବା ଆକାଉଣ୍ଟକୁ ତୁରନ୍ତ ସୁରକ୍ଷିତ କରନ୍ତୁ, ଅଧିକୃତ ବ୍ୟାଙ୍କ ଚ୍ୟାନେଲ୍ ମାଧ୍ୟମରେ ରିପୋର୍ଟ କରନ୍ତୁ ଏବଂ ଟ୍ରାନ୍ଜାକ୍ସନ୍ ବିବରଣୀ ରଖନ୍ତୁ। OTP କିମ୍ବା PIN କାହାକୁ ମଧ୍ୟ ଦିଅନ୍ତୁ ନାହିଁ।`,
  COMPLAINT: `ଅଭିଯୋଗ ଦାଖଲ କରିବାକୁ ଅଧିକୃତ ବ୍ୟାଙ୍କ ଗ୍ରିଭାନ୍ସ/କଷ୍ଟମର୍-କେୟାର୍ ଚ୍ୟାନେଲ୍ କିମ୍ବା ଶାଖା ବ୍ୟବହାର କରନ୍ତୁ। ଅଭିଯୋଗ କିମ୍ବା reference number ରଖନ୍ତୁ।`,
  ACCOUNT_STATUS: `ଡେମୋ ଆକାଉଣ୍ଟର ସ୍ଥିତି Active। ଆପଣଙ୍କ ପ୍ରକୃତ ଆକାଉଣ୍ଟର ସ୍ଥିତି ଅଧିକୃତ ବ୍ୟାଙ୍କିଂ ଚ୍ୟାନେଲ୍ ମାଧ୍ୟମରେ ଯାଞ୍ଚ କରନ୍ତୁ।`,
  BANK_DETAILS: `ଏହି ପ୍ରୋଟୋଟାଇପ୍ ଆକାଉଣ୍ଟ, ପେମେଣ୍ଟ, କାର୍ଡ, KYC, ଶାଖା ଏବଂ ଗ୍ରାହକ ସୁରକ୍ଷା ସମ୍ବନ୍ଧୀୟ SBI ଭଏସ୍-ବ୍ୟାଙ୍କିଂ ବ୍ୟବହାର ଦେଖାଏ।`,
  HELP: `ଆପଣ ବାଲାନ୍ସ, ଆକାଉଣ୍ଟ ନମ୍ବର, ମିନି ଷ୍ଟେଟମେଣ୍ଟ, ଶାଖା/ATM, IFSC, ବ୍ୟାଙ୍କ ସମୟ, ସର୍ବନିମ୍ନ/ସର୍ବାଧିକ ବାଲାନ୍ସ, UPI ବିଫଳ/ପେଣ୍ଡିଂ, ହଜିଥିବା କାର୍ଡ, PIN, KYC, ନୋମିନି, ଚେକ୍, ନଗଦ ଜମା/ଉଠାଣ, ସୀମା, ଚାର୍ଜ, ସୁଧ, FD, ଋଣ, EMI, ମୋବାଇଲ୍ ବ୍ୟାଙ୍କିଂ, ପାସୱାର୍ଡ, ଠକେଇ ଏବଂ ଅଭିଯୋଗ ବିଷୟରେ ପଚାରିପାରିବେ।`,
  UNKNOWN_INTENT: `ମୁଁ ଆପଣଙ୍କ ପ୍ରଶ୍ନକୁ ସମ୍ପୂର୍ଣ୍ଣ ବୁଝିପାରିଲି ନାହିଁ। “ମୋ ବାଲାନ୍ସ କେତେ?”, “ମୋ UPI ପେମେଣ୍ଟ ପେଣ୍ଡିଂ ଅଛି”, “ମୋ କାର୍ଡ ହଜିଯାଇଛି” କିମ୍ବା “ନିକଟସ୍ଥ ATM କେଉଁଠି?” ଭଳି ସରଳ ଶବ୍ଦରେ ପଚାରନ୍ତୁ।`
},
  pa: {
  CHECK_BALANCE: `ਤੁਹਾਡੇ ਡੈਮੋ ਸੇਵਿੰਗਜ਼ ਖਾਤੇ ਵਿੱਚ ਉਪਲਬਧ ਬਕਾਇਆ ₹12,500 ਹੈ। ਇਹ ਸਿਰਫ਼ ਪ੍ਰੋਟੋਟਾਈਪ ਲਈ ਮੌਕ ਡਾਟਾ ਹੈ।`,
  CREDIT_CARD_APPLICATION: `ਕ੍ਰੈਡਿਟ ਕਾਰਡ ਲਈ ਅਰਜ਼ੀ ਦੇਣ ਵਾਸਤੇ ਤੁਸੀਂ YONO ਐਪ ਜਾਂ ਇੰਟਰਨੈੱਟ ਬੈਂਕਿੰਗ ਰਾਹੀਂ ਆਨਲਾਈਨ ਅਰਜ਼ੀ ਦੇ ਸਕਦੇ ਹੋ। ਤੁਸੀਂ ਆਪਣੀ ਆਮਦਨ ਅਤੇ ਪਛਾਣ ਦੇ ਸਬੂਤਾਂ ਨਾਲ ਨਜ਼ਦੀਕੀ ਸ਼ਾਖਾ ਵਿੱਚ ਵੀ ਜਾ ਸਕਦੇ ਹੋ।`,
  DEBIT_CARD_APPLICATION: `ਨਵਾਂ ਡੈਬਿਟ ਕਾਰਡ ਲੈਣ ਲਈ YONO ਐਪ ਜਾਂ ਇੰਟਰਨੈੱਟ ਬੈਂਕਿੰਗ ਵਿੱਚ ਲੌਗਇਨ ਕਰਕੇ 'Card Services' ਵਿੱਚ ਜਾ ਕੇ ਬੇਨਤੀ ਦਰਜ ਕਰੋ। ਤੁਸੀਂ ਆਪਣੀ ਹੋਮ ਬ੍ਰਾਂਚ ਵਿੱਚ ਜਾ ਕੇ ਵੀ ਅਰਜ਼ੀ ਦੇ ਸਕਦੇ ਹੋ।`,

  ACCOUNT_NUMBER: `ਤੁਹਾਡੇ ਡੈਮੋ ਖਾਤੇ ਦੇ ਆਖਰੀ ਚਾਰ ਅੰਕ 1234 ਹਨ। ਸੁਰੱਖਿਆ ਕਾਰਨਾਂ ਕਰਕੇ ਪੂਰਾ ਖਾਤਾ ਨੰਬਰ ਨਹੀਂ ਦੱਸਿਆ ਜਾਂਦਾ।`,
  MINI_STATEMENT: `ਹਾਲੀਆ ਲੈਣ-ਦੇਣ: 14 ਅਗਸਤ ₹5,000 ਨਕਦ ਜਮ੍ਹਾਂ, 12 ਅਗਸਤ ₹500 UPI ਭੁਗਤਾਨ ਅਤੇ 10 ਅਗਸਤ ₹2,000 ATM ਨਿਕਾਸੀ।`,
  BANK_TIMINGS: `ਇਸ ਡੈਮੋ ਲਈ ਬੈਂਕ ਸ਼ਾਖਾ ਦਾ ਸਮਾਂ ਸਵੇਰੇ 10 ਵਜੇ ਤੋਂ ਸ਼ਾਮ 4 ਵਜੇ ਤੱਕ ਹੈ। ਛੁੱਟੀਆਂ ਦੌਰਾਨ ਸਮਾਂ ਵੱਖਰਾ ਹੋ ਸਕਦਾ ਹੈ।`,
  NEARBY_BRANCH: `ਇਸ ਪ੍ਰੋਟੋਟਾਈਪ ਡੈਮੋ ਵਿੱਚ ਤੁਹਾਡੀ ਨਜ਼ਦੀਕੀ ਸ਼ਾਖਾ Civil Lines, Prayagraj ਦਿਖਾਈ ਗਈ ਹੈ। ਅਸਲ ਦੂਰੀ ਅਤੇ ਲਾਈਵ ਟ੍ਰੈਕਿੰਗ ਲਈ ਮੈਪ API ਅਤੇ ਲੋਕੇਸ਼ਨ ਦੀ ਇਜਾਜ਼ਤ ਦੀ ਲੋੜ ਹੋਵੇਗੀ।`,

  DEBIT_CARD_DOCUMENTS: `ਆਮ ਤੌਰ 'ਤੇ ਜੇ ਤੁਹਾਡਾ ਬੈਂਕ ਖਾਤਾ ਪੂਰੀ ਤਰ੍ਹਾਂ KYC ਅਪਡੇਟ ਹੈ ਤਾਂ ਡੈਬਿਟ ਕਾਰਡ ਲਈ ਵੱਖਰੇ ਦਸਤਾਵੇਜ਼ਾਂ ਦੀ ਲੋੜ ਨਹੀਂ ਹੁੰਦੀ। ਨਵੇਂ ਖਾਤੇ ਲਈ ਆਮ ਪਛਾਣ ਸਬੂਤ (ਆਧਾਰ, PAN) ਅਤੇ ਪਤੇ ਦਾ ਸਬੂਤ ਕਾਫ਼ੀ ਹੁੰਦਾ ਹੈ।`,
  KYC_DOCUMENTS: `KYC ਵੈਰੀਫਿਕੇਸ਼ਨ ਪੂਰੀ ਕਰਨ ਲਈ ਵੈਧ ਪਛਾਣ ਸਬੂਤ (ਜਿਵੇਂ ਆਧਾਰ ਕਾਰਡ, PAN, ਵੋਟਰ ID ਜਾਂ ਪਾਸਪੋਰਟ) ਅਤੇ ਮੌਜੂਦਾ ਪਤੇ ਦਾ ਸਬੂਤ ਚਾਹੀਦਾ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਅਸਲ ਦਸਤਾਵੇਜ਼ਾਂ ਅਤੇ ਉਨ੍ਹਾਂ ਦੀਆਂ ਕਾਪੀਆਂ ਨਾਲ ਨਜ਼ਦੀਕੀ ਸ਼ਾਖਾ ਵਿੱਚ ਜਾਓ।`,

  ATM: `ਡੈਮੋ ਵਿੱਚ Civil Lines, Prayagraj ਦਾ SBI ATM ਦਿਖਾਇਆ ਗਿਆ ਹੈ। ਅਸਲ ATM ਲੱਭਣ ਲਈ ਲੋਕੇਸ਼ਨ ਦੀ ਇਜਾਜ਼ਤ ਦੀ ਲੋੜ ਹੋਵੇਗੀ।`,
  IFSC: `ਪ੍ਰੋਟੋਟਾਈਪ ਵਿੱਚ ਡੈਮੋ IFSC SBIN0000000 ਵਰਤਿਆ ਗਿਆ ਹੈ। ਅਸਲ ਟ੍ਰਾਂਸਫਰ ਲਈ ਹਮੇਸ਼ਾ ਆਪਣੀ ਸ਼ਾਖਾ ਦਾ ਅਧਿਕਾਰਤ IFSC ਵਰਤੋ।`,
  ACCOUNT_TYPE: `ਇਸ ਪ੍ਰੋਟੋਟਾਈਪ ਵਿੱਚ ਡੈਮੋ ਸੇਵਿੰਗਜ਼ ਖਾਤਾ ਵਰਤਿਆ ਗਿਆ ਹੈ।`,
  ACCOUNT_OPENING: `ਨਵਾਂ ਖਾਤਾ ਖੋਲ੍ਹਣ ਲਈ ਵੈਧ ਪਛਾਣ ਸਬੂਤ (ਜਿਵੇਂ ਆਧਾਰ ਕਾਰਡ, PAN ਜਾਂ ਪਾਸਪੋਰਟ) ਅਤੇ ਮੌਜੂਦਾ ਪਤੇ ਦਾ ਸਬੂਤ ਚਾਹੀਦਾ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਅਸਲ ਦਸਤਾਵੇਜ਼ਾਂ ਅਤੇ ਉਨ੍ਹਾਂ ਦੀਆਂ ਕਾਪੀਆਂ ਨਾਲ ਨਜ਼ਦੀਕੀ ਸ਼ਾਖਾ ਵਿੱਚ ਜਾਓ।`,
  HOLIDAY_BANK: `SBI ਬੈਂਕ ਦੀਆਂ ਸ਼ਾਖਾਵਾਂ ਸਾਰੇ ਐਤਵਾਰ ਅਤੇ ਹਰ ਮਹੀਨੇ ਦੇ ਦੂਜੇ ਅਤੇ ਚੌਥੇ ਸ਼ਨੀਵਾਰ ਨੂੰ ਬੰਦ ਰਹਿੰਦੀਆਂ ਹਨ। ਸਰਕਾਰੀ, ਰਾਸ਼ਟਰੀ ਅਤੇ ਖੇਤਰੀ ਛੁੱਟੀਆਂ ਦੀ ਪੂਰੀ ਸੂਚੀ ਲਈ SBI ਦਾ ਅਧਿਕਾਰਤ 'Holiday Calendar' ਦੇਖੋ। ਤਿਉਹਾਰਾਂ ਦੀਆਂ ਤਾਰੀਖਾਂ ਰਾਜ ਅਨੁਸਾਰ ਵੱਖਰੀਆਂ ਹੋ ਸਕਦੀਆਂ ਹਨ।`,

  MAX_BALANCE: `ਹਰ SBI ਖਾਤੇ ਲਈ ਕੋਈ ਇੱਕ ਨਿਰਧਾਰਤ ਵੱਧ ਤੋਂ ਵੱਧ ਬਕਾਇਆ ਨਹੀਂ ਹੁੰਦਾ। ਇਹ ਖਾਤੇ ਦੀ ਕਿਸਮ ਅਤੇ ਉਸ ਦੀਆਂ ਸ਼ਰਤਾਂ 'ਤੇ ਨਿਰਭਰ ਕਰਦਾ ਹੈ। ਵੌਇਸ ਅਸਿਸਟੈਂਟ ਵੱਲੋਂ ਦੱਸੀ ਕਿਸੇ ਨਿਰਧਾਰਤ ਰਕਮ 'ਤੇ ਨਿਰਭਰ ਨਾ ਕਰੋ।`,
  MINIMUM_BALANCE: `ਘੱਟੋ-ਘੱਟ ਬਕਾਇਆ ਰੱਖਣ ਦੇ ਨਿਯਮ ਖਾਤੇ ਦੀ ਕਿਸਮ 'ਤੇ ਨਿਰਭਰ ਕਰਦੇ ਹਨ। ਆਪਣੇ ਸੇਵਿੰਗਜ਼ ਉਤਪਾਦ ਦੀਆਂ ਅਧਿਕਾਰਤ ਸ਼ਰਤਾਂ ਦੀ ਜਾਂਚ ਕਰੋ।`,
  UPI_FAILED: `ਜੇ UPI ਭੁਗਤਾਨ ਅਸਫਲ ਹੋ ਗਿਆ ਹੈ, ਤਾਂ ਪਹਿਲਾਂ ਲੈਣ-ਦੇਣ ਦੀ ਸਥਿਤੀ ਅਤੇ ਇਹ ਜਾਂਚੋ ਕਿ ਤੁਹਾਡੇ ਖਾਤੇ ਵਿੱਚੋਂ ਪੈਸੇ ਕੱਟੇ ਹਨ ਜਾਂ ਨਹੀਂ। ਟ੍ਰਾਂਜ਼ੈਕਸ਼ਨ ID ਸੰਭਾਲ ਕੇ ਰੱਖੋ ਅਤੇ ਲੋੜ ਪੈਣ 'ਤੇ ਅਧਿਕਾਰਤ UPI ਜਾਂ ਬੈਂਕ ਚੈਨਲ ਰਾਹੀਂ ਸ਼ਿਕਾਇਤ ਕਰੋ।`,
  UPI_PENDING: `ਜੇ UPI ਭੁਗਤਾਨ ਪੈਂਡਿੰਗ ਹੈ ਤਾਂ ਤੁਰੰਤ ਦੁਬਾਰਾ ਭੁਗਤਾਨ ਨਾ ਕਰੋ। ਟ੍ਰਾਂਜ਼ੈਕਸ਼ਨ ਦੀ ਸਥਿਤੀ ਜਾਂਚੋ ਅਤੇ ਸਥਿਤੀ ਸਪਸ਼ਟ ਹੋਣ ਤੋਂ ਬਾਅਦ ਲਾਭਪਾਤਰੀ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ।`,

  CREDIT_CARD_DOCUMENTS: `ਕ੍ਰੈਡਿਟ ਕਾਰਡ ਲਈ ਪਛਾਣ ਸਬੂਤ (PAN ਕਾਰਡ, ਆਧਾਰ ਕਾਰਡ), ਮੌਜੂਦਾ ਪਤੇ ਦਾ ਸਬੂਤ ਅਤੇ ਆਮਦਨ ਦਾ ਸਬੂਤ (ਜਿਵੇਂ ਪਿਛਲੇ 3 ਮਹੀਨਿਆਂ ਦੀਆਂ ਤਨਖਾਹ ਸਲਿੱਪਾਂ, ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਜਾਂ ਤਾਜ਼ਾ ITR) ਚਾਹੀਦਾ ਹੋ ਸਕਦਾ ਹੈ।`,
  LOAN_DOCUMENTS: `ਲੋਨ ਲਈ ਆਮ ਤੌਰ 'ਤੇ ਪਛਾਣ ਸਬੂਤ (ਆਧਾਰ, PAN), ਪਤੇ ਦਾ ਸਬੂਤ, ਪਿਛਲੇ 6 ਮਹੀਨਿਆਂ ਦੀ ਬੈਂਕ ਸਟੇਟਮੈਂਟ ਅਤੇ ਆਮਦਨ ਦਾ ਸਬੂਤ (ਜਿਵੇਂ ਤਨਖਾਹ ਸਲਿੱਪ, Form 16 ਜਾਂ ITR) ਚਾਹੀਦਾ ਹੈ। ਸਹੀ ਦਸਤਾਵੇਜ਼ਾਂ ਦੀ ਸੂਚੀ ਲੋਨ ਦੀ ਕਿਸਮ 'ਤੇ ਨਿਰਭਰ ਕਰਦੀ ਹੈ।`,

  UPI_NOT_RECEIVED: `ਜੇ ਤੁਹਾਡੇ ਖਾਤੇ ਵਿੱਚੋਂ ਪੈਸੇ ਕੱਟ ਗਏ ਹਨ ਪਰ ਪ੍ਰਾਪਤਕਰਤਾ ਨੂੰ ਪੈਸੇ ਨਹੀਂ ਮਿਲੇ, ਤਾਂ ਟ੍ਰਾਂਜ਼ੈਕਸ਼ਨ ID ਸੰਭਾਲੋ ਅਤੇ ਅਧਿਕਾਰਤ UPI ਐਪ ਵਿੱਚ dispute ਜਾਂ complaint ਦਾ ਵਿਕਲਪ ਵਰਤੋ।`,
  ATM_CASH_NOT_RECEIVED: `ਜੇ ATM ਨੇ ਨਕਦ ਨਹੀਂ ਦਿੱਤਾ ਪਰ ਤੁਹਾਡੇ ਖਾਤੇ ਵਿੱਚੋਂ ਪੈਸੇ ਕੱਟ ਗਏ ਹਨ, ਤਾਂ ਟ੍ਰਾਂਜ਼ੈਕਸ਼ਨ ID ਜਾਂ ਰਸੀਦ ਸੰਭਾਲੋ ਅਤੇ ਬੈਂਕ ਵਿੱਚ ATM dispute ਦਰਜ ਕਰੋ।`,
  CARD_BLOCK: `ਜੇ ਤੁਹਾਡਾ ਡੈਬਿਟ ਕਾਰਡ ਗੁੰਮ ਜਾਂ ਚੋਰੀ ਹੋ ਗਿਆ ਹੈ, ਤਾਂ ਅਧਿਕਾਰਤ ਬੈਂਕ ਚੈਨਲ ਰਾਹੀਂ ਤੁਰੰਤ ਕਾਰਡ ਨੂੰ ਬਲੌਕ ਜਾਂ ਹੌਟਲਿਸਟ ਕਰੋ ਅਤੇ ਨਵੇਂ ਕਾਰਡ ਲਈ ਬੇਨਤੀ ਕਰੋ।`,
  PIN: `ਜੇ ਤੁਸੀਂ ਆਪਣਾ PIN ਭੁੱਲ ਗਏ ਹੋ, ਤਾਂ ਅਧਿਕਾਰਤ ATM, ਮੋਬਾਈਲ ਜਾਂ ਇੰਟਰਨੈੱਟ ਬੈਂਕਿੰਗ ਰਾਹੀਂ PIN ਰੀਸੈੱਟ ਕਰਨ ਦੀ ਪ੍ਰਕਿਰਿਆ ਵਰਤੋ। ਆਪਣਾ PIN ਕਿਸੇ ਨਾਲ ਸਾਂਝਾ ਨਾ ਕਰੋ।`,
  KYC: `KYC ਪੂਰਾ ਜਾਂ ਅਪਡੇਟ ਕਰਨ ਲਈ ਵੈਧ ਪਛਾਣ ਅਤੇ ਪਤੇ ਦੇ ਸਬੂਤਾਂ ਨਾਲ ਨਜ਼ਦੀਕੀ SBI ਸ਼ਾਖਾ ਵਿੱਚ ਜਾਓ। ਸੁਰੱਖਿਆ ਲਈ ਆਪਣਾ OTP ਜਾਂ PIN ਕਿਸੇ ਨਾਲ ਵੀ ਸਾਂਝਾ ਨਾ ਕਰੋ।`,

  NOMINEE: `ਨੋਮੀਨੀ ਜੋੜਨ ਜਾਂ ਬਦਲਣ ਲਈ ਬੈਂਕ ਦੀ ਅਧਿਕਾਰਤ ਪ੍ਰਕਿਰਿਆ ਜਾਂ ਸ਼ਾਖਾ ਦੀ ਵਰਤੋਂ ਕਰੋ।`,
  CHEQUE: `ਤੁਸੀਂ ਅਧਿਕਾਰਤ ਬੈਂਕਿੰਗ ਚੈਨਲ ਰਾਹੀਂ ਚੈੱਕਬੁੱਕ ਲਈ ਬੇਨਤੀ ਕਰ ਸਕਦੇ ਹੋ। ਚੈੱਕ 'ਤੇ ਕਦੇ ਵੀ OTP, PIN ਜਾਂ ਲੌਗਇਨ ਵੇਰਵੇ ਨਾ ਲਿਖੋ।`,
  CASH_DEPOSIT: `ਨਕਦ ਜਮ੍ਹਾਂ ਕਰਨ ਲਈ ਉਪਲਬਧ ਸ਼ਾਖਾ ਕਾਊਂਟਰ ਜਾਂ ਕੈਸ਼-ਡਿਪਾਜ਼ਿਟ ਮਸ਼ੀਨ ਵਰਤੋ ਅਤੇ ਰਸੀਦ ਸੰਭਾਲ ਕੇ ਰੱਖੋ।`,
  CASH_WITHDRAWAL: `ਤੁਸੀਂ ATM ਜਾਂ ਸ਼ਾਖਾ ਤੋਂ ਨਕਦ ਕੱਢ ਸਕਦੇ ਹੋ। ਆਪਣਾ PIN ਕਿਸੇ ਨਾਲ ਸਾਂਝਾ ਨਾ ਕਰੋ ਅਤੇ ਟ੍ਰਾਂਜ਼ੈਕਸ਼ਨ ਦੀ ਰਸੀਦ ਸੰਭਾਲੋ।`,
  CARD_LIMIT: `ਡੈਬਿਟ ਕਾਰਡ ਅਤੇ ATM ਦੀਆਂ ਸੀਮਾਵਾਂ ਕਾਰਡ ਜਾਂ ਖਾਤੇ ਦੀ ਕਿਸਮ 'ਤੇ ਨਿਰਭਰ ਕਰਦੀਆਂ ਹਨ। ਆਪਣੀ ਅਧਿਕਾਰਤ ਕਾਰਡ ਸੀਮਾ ਜਾਂਚੋ; ਪ੍ਰੋਟੋਟਾਈਪ ਕਿਸੇ ਇੱਕ ਸਰਵਭੌਮ ਸੀਮਾ ਨੂੰ ਨਹੀਂ ਮੰਨਦਾ।`,
  TRANSFER_LIMIT: `UPI ਅਤੇ ਫੰਡ ਟ੍ਰਾਂਸਫਰ ਦੀਆਂ ਸੀਮਾਵਾਂ ਬੈਂਕ, ਖਾਤੇ ਅਤੇ ਭੁਗਤਾਨ ਦੇ ਤਰੀਕੇ ਅਨੁਸਾਰ ਵੱਖਰੀਆਂ ਹੋ ਸਕਦੀਆਂ ਹਨ। ਟ੍ਰਾਂਸਫਰ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਆਪਣੀ ਅਧਿਕਾਰਤ ਐਪ ਵਿੱਚ ਮੌਜੂਦਾ ਸੀਮਾ ਜਾਂਚੋ।`,
  CHARGES: `ਬੈਂਕ ਦੇ ਚਾਰਜ ਸੇਵਾ ਅਤੇ ਖਾਤੇ ਦੀ ਕਿਸਮ 'ਤੇ ਨਿਰਭਰ ਕਰਦੇ ਹਨ। ਕਿਸੇ ਫੀਸ ਦੀ ਰਕਮ 'ਤੇ ਭਰੋਸਾ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਮੌਜੂਦਾ ਅਧਿਕਾਰਤ ਚਾਰਜ ਸੂਚੀ ਜਾਂਚੋ।`,
  INTEREST: `ਸੇਵਿੰਗਜ਼ ਅਤੇ FD ਦੀਆਂ ਵਿਆਜ ਦਰਾਂ ਉਤਪਾਦ 'ਤੇ ਨਿਰਭਰ ਕਰਦੀਆਂ ਹਨ ਅਤੇ ਬਦਲ ਸਕਦੀਆਂ ਹਨ। ਕੋਈ ਫੈਸਲਾ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਮੌਜੂਦਾ ਅਧਿਕਾਰਤ ਵਿਆਜ ਦਰ ਜਾਂਚੋ।`,
  FD: `Fixed Deposit ਵਿੱਚ ਪੈਸਾ ਚੁਣੀ ਹੋਈ ਮਿਆਦ ਲਈ ਰੱਖਿਆ ਜਾਂਦਾ ਹੈ ਅਤੇ ਵਿਆਜ ਮਿਲਦਾ ਹੈ। ਵਿਆਜ ਦਰਾਂ ਅਤੇ ਸਮੇਂ ਤੋਂ ਪਹਿਲਾਂ ਪੈਸਾ ਕੱਢਣ ਦੇ ਨਿਯਮ ਉਤਪਾਦ ਅਨੁਸਾਰ ਵੱਖਰੇ ਹੁੰਦੇ ਹਨ।`,
  LOAN: `ਤੁਸੀਂ YONO ਐਪ ਜਾਂ ਇੰਟਰਨੈੱਟ ਬੈਂਕਿੰਗ ਰਾਹੀਂ Home Loan, Personal Loan, Car Loan ਜਾਂ Education Loan ਲਈ ਆਨਲਾਈਨ ਅਰਜ਼ੀ ਦੇ ਸਕਦੇ ਹੋ। ਯੋਗਤਾ ਅਤੇ ਲੋੜੀਂਦੇ ਦਸਤਾਵੇਜ਼ਾਂ ਬਾਰੇ ਜਾਣਨ ਲਈ ਨਜ਼ਦੀਕੀ ਸ਼ਾਖਾ ਵਿੱਚ ਜਾਓ।`,

  LOAN_EMI: `ਤੁਹਾਡੀ EMI ਅਤੇ due date ਤੁਹਾਡੇ ਲੋਨ ਖਾਤੇ 'ਤੇ ਨਿਰਭਰ ਕਰਦੀ ਹੈ। ਇਹ ਡੈਮੋ ਕੋਈ ਨਿਰਧਾਰਤ EMI ਨਹੀਂ ਬਣਾਉਂਦਾ; ਅਧਿਕਾਰਤ ਲੋਨ ਸਟੇਟਮੈਂਟ ਜਾਂ ਐਪ ਵਿੱਚ ਜਾਂਚ ਕਰੋ।`,
  MOBILE_BANKING: `ਮੋਬਾਈਲ ਜਾਂ ਨੈੱਟ ਬੈਂਕਿੰਗ ਲਈ ਸਿਰਫ਼ ਅਧਿਕਾਰਤ ਬੈਂਕ ਐਪ ਜਾਂ ਵੈੱਬਸਾਈਟ ਵਰਤੋ। ਅਣਜਾਣ ਲਿੰਕਾਂ 'ਤੇ ਲੌਗਇਨ ਵੇਰਵੇ ਨਾ ਦਿਓ।`,
  PASSWORD: `ਜੇ ਤੁਸੀਂ ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ ਹੋ ਤਾਂ ਅਧਿਕਾਰਤ password-reset ਪ੍ਰਕਿਰਿਆ ਵਰਤੋ। ਆਪਣਾ ਪਾਸਵਰਡ, OTP, PIN ਜਾਂ CVV ਕਿਸੇ ਨਾਲ ਸਾਂਝਾ ਨਾ ਕਰੋ।`,
  FRAUD: `ਜੇ ਕੋਈ ਅਣਅਧਿਕਾਰਤ ਲੈਣ-ਦੇਣ ਹੋਇਆ ਹੈ ਤਾਂ ਪ੍ਰਭਾਵਿਤ ਕਾਰਡ ਜਾਂ ਖਾਤੇ ਨੂੰ ਤੁਰੰਤ ਸੁਰੱਖਿਅਤ ਕਰੋ, ਅਧਿਕਾਰਤ ਬੈਂਕ ਚੈਨਲ ਰਾਹੀਂ ਰਿਪੋਰਟ ਕਰੋ ਅਤੇ ਲੈਣ-ਦੇਣ ਦੇ ਵੇਰਵੇ ਸੰਭਾਲੋ। OTP ਜਾਂ PIN ਕਿਸੇ ਨਾਲ ਸਾਂਝਾ ਨਾ ਕਰੋ।`,
  COMPLAINT: `ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰਨ ਲਈ ਅਧਿਕਾਰਤ ਬੈਂਕ ਗ੍ਰੀਵੈਂਸ/ਕਸਟਮਰ-ਕੇਅਰ ਚੈਨਲ ਜਾਂ ਸ਼ਾਖਾ ਦੀ ਵਰਤੋਂ ਕਰੋ। ਸ਼ਿਕਾਇਤ ਜਾਂ ਰੈਫਰੈਂਸ ਨੰਬਰ ਸੰਭਾਲ ਕੇ ਰੱਖੋ।`,
  ACCOUNT_STATUS: `ਡੈਮੋ ਖਾਤੇ ਦੀ ਸਥਿਤੀ Active ਹੈ। ਆਪਣੇ ਅਸਲ ਖਾਤੇ ਦੀ ਸਥਿਤੀ ਅਧਿਕਾਰਤ ਬੈਂਕਿੰਗ ਚੈਨਲ ਰਾਹੀਂ ਜਾਂਚੋ।`,
  BANK_DETAILS: `ਇਹ ਪ੍ਰੋਟੋਟਾਈਪ ਖਾਤਿਆਂ, ਭੁਗਤਾਨਾਂ, ਕਾਰਡਾਂ, KYC, ਸ਼ਾਖਾਵਾਂ ਅਤੇ ਗਾਹਕ ਸੁਰੱਖਿਆ ਨਾਲ ਸੰਬੰਧਿਤ SBI ਵੌਇਸ-ਬੈਂਕਿੰਗ ਵਰਤੋਂ ਦੇ ਮਾਮਲੇ ਦਿਖਾਉਂਦਾ ਹੈ।`,
  HELP: `ਤੁਸੀਂ ਬਕਾਇਆ, ਖਾਤਾ ਨੰਬਰ, ਮਿੰਨੀ ਸਟੇਟਮੈਂਟ, ਸ਼ਾਖਾਵਾਂ/ATM, IFSC, ਬੈਂਕ ਦੇ ਸਮੇਂ, ਘੱਟੋ-ਘੱਟ/ਵੱਧ ਤੋਂ ਵੱਧ ਬਕਾਇਆ, UPI ਅਸਫਲ/ਪੈਂਡਿੰਗ, ਗੁੰਮ ਹੋਇਆ ਕਾਰਡ, PIN, KYC, ਨੋਮੀਨੀ, ਚੈੱਕ, ਨਕਦ ਜਮ੍ਹਾਂ/ਨਿਕਾਸੀ, ਸੀਮਾਵਾਂ, ਚਾਰਜ, ਵਿਆਜ, FD, ਲੋਨ, EMI, ਮੋਬਾਈਲ ਬੈਂਕਿੰਗ, ਪਾਸਵਰਡ, ਧੋਖਾਧੜੀ ਅਤੇ ਸ਼ਿਕਾਇਤਾਂ ਬਾਰੇ ਪੁੱਛ ਸਕਦੇ ਹੋ।`,
  UNKNOWN_INTENT: `ਮੈਂ ਤੁਹਾਡਾ ਸਵਾਲ ਪੂਰੀ ਤਰ੍ਹਾਂ ਨਹੀਂ ਸਮਝ ਸਕਿਆ। “ਮੇਰਾ ਬਕਾਇਆ ਕਿੰਨਾ ਹੈ?”, “ਮੇਰਾ UPI ਭੁਗਤਾਨ ਪੈਂਡਿੰਗ ਹੈ”, “ਮੇਰਾ ਕਾਰਡ ਗੁੰਮ ਹੋ ਗਿਆ ਹੈ” ਜਾਂ “ਨਜ਼ਦੀਕੀ ATM ਕਿੱਥੇ ਹੈ?” ਵਰਗੇ ਸਧਾਰਨ ਸ਼ਬਦਾਂ ਵਿੱਚ ਪੁੱਛੋ।`
},
  sa: {
  CHECK_BALANCE: `भवतः डेमो-सञ्चय-खाते उपलब्धं शेषधनं ₹12,500 अस्ति। एतत् केवलं प्रोटोटाइप्-प्रदर्शनाय प्रयुक्तं नमुना-तथ्यम् अस्ति।`,
  CREDIT_CARD_APPLICATION: `क्रेडिट्-कार्ड् प्राप्तुं YONO-अनुप्रयोगेन अथवा अन्तर्जाल-बैंकिङ्ग्-माध्यमेन ऑनलाइन आवेदनं कर्तुं शक्नोति। अथवा आय-परिचय-प्रमाणपत्रैः सह समीपस्थं शाखां गन्तुं शक्नोति।`,
  DEBIT_CARD_APPLICATION: `नूतन-डेबिट्-कार्ड् प्राप्तुं YONO-अनुप्रयोगे अथवा अन्तर्जाल-बैंकिङ्गे प्रवेशं कृत्वा 'Card Services' मध्ये आवेदनं कर्तुं शक्नोति। गृहशाखायाम् अपि आवेदनं कर्तुं शक्यते।`,

  ACCOUNT_NUMBER: `भवतः डेमो-खातस्य अन्तिमाः चत्वारः अङ्काः 1234 सन्ति। सुरक्षाकारणात् पूर्णः खाता-सङ्ख्या न कथ्यते।`,
  MINI_STATEMENT: `अद्यतनानि व्यवहाराः: अगस्त्-मासस्य 14 दिनाङ्के ₹5,000 नगद्-जमा, 12 दिनाङ्के ₹500 UPI-भुगतानम्, तथा 10 दिनाङ्के ₹2,000 ATM-निष्कासनम्।`,
  BANK_TIMINGS: `अस्य प्रदर्शनस्य कृते शाखायाः समयः प्रातः 10 वादनात् सायं 4 वादनपर्यन्तम् अस्ति। अवकाशदिवसेषु समयः भिन्नः भवितुम् अर्हति।`,
  NEARBY_BRANCH: `अस्मिन् प्रोटोटाइप्-प्रदर्शने भवतः समीपस्थ-शाखा Civil Lines, Prayagraj इति दर्शिता अस्ति। वास्तविक-दूरी तथा प्रत्यक्ष-अनुसरणाय मानचित्र-API तथा स्थान-अनुमतिः आवश्यकौ स्तः।`,

  DEBIT_CARD_DOCUMENTS: `सामान्यतः यदि भवतः बैंक-खातस्य KYC पूर्णतया अद्यतनम् अस्ति, तर्हि डेबिट्-कार्ड् कृते पृथक् दस्तावेजाः आवश्यकाः न भवन्ति। नूतन-खातायै सामान्य-परिचय-प्रमाणं (आधार, PAN) तथा निवास-स्थानस्य प्रमाणं पर्याप्तम् अस्ति।`,
  KYC_DOCUMENTS: `KYC-सत्यापनं पूर्णं कर्तुं वैधं परिचय-प्रमाणं (यथा आधार-कार्ड्, PAN, मतदाता-परिचयपत्रं वा पासपोर्ट्) तथा वर्तमान-निवास-प्रमाणं आवश्यकम् अस्ति। कृपया मूल-दस्तावेजैः तेषां प्रतिलिपिभिः च सह समीपस्थं शाखां गच्छतु।`,

  ATM: `डेमोमध्ये Civil Lines, Prayagraj स्थितः SBI ATM दर्शितः अस्ति। वास्तविक-ATM-अन्वेषणाय स्थान-अनुमतिः आवश्यकम् अस्ति।`,
  IFSC: `अस्मिन् प्रोटोटाइप् मध्ये डेमो IFSC SBIN0000000 प्रयुक्तम् अस्ति। वास्तविक-धन-स्थानान्तरणाय सदैव स्वशाखायाः अधिकृतं IFSC प्रयोगं कुर्वन्तु।`,
  ACCOUNT_TYPE: `अस्मिन् प्रोटोटाइप् मध्ये डेमो-सञ्चय-खातं प्रयुक्तम् अस्ति।`,
  ACCOUNT_OPENING: `नूतनं खातं उद्घाटयितुं वैधं परिचय-प्रमाणं (यथा आधार-कार्ड्, PAN अथवा पासपोर्ट्) तथा वर्तमान-निवास-प्रमाणं आवश्यकम् अस्ति। कृपया मूल-दस्तावेजैः तेषां प्रतिलिपिभिः च सह समीपस्थं शाखां गच्छतु।`,
  HOLIDAY_BANK: `SBI-बैंकस्य शाखाः सर्वेषु रविवासरेषु तथा प्रत्येक-मासस्य द्वितीये चतुर्थे च शनिवासरेषु बन्दाः भवन्ति। सार्वजनिकानां, राष्ट्रियानां, प्रादेशिकानां च अवकाशानां पूर्णसूच्यै SBI-संस्थायाः अधिकृतं 'Holiday Calendar' पश्यन्तु। उत्सव-दिनाङ्काः राज्यभेदेन भिन्नाः भवितुम् अर्हन्ति।`,

  MAX_BALANCE: `प्रत्येकस्य SBI-खातस्य कृते एकं सार्वत्रिकं अधिकतम-शेषधनं नास्ति। तत् खातस्य प्रकारे तस्य नियमेषु च निर्भरम् अस्ति। वाणी-सहायकस्य निश्चित-राशौ निर्भरं मा भवतु।`,
  MINIMUM_BALANCE: `न्यूनतम-शेषधनस्य नियमाः खातस्य प्रकारे निर्भरन्ति। स्वस्य सञ्चय-उत्पादस्य अधिकृत-नियमाः परीक्षन्ताम्।`,
  UPI_FAILED: `यदि UPI-भुगतानं विफलं जातम्, प्रथमं व्यवहारस्य स्थितिं तथा खातात् धनं निष्कासितम् वा न वा इति परीक्षताम्। व्यवहार-ID सुरक्षितं स्थापयित्वा आवश्यकतायां अधिकृत-UPI अथवा बैंक्-माध्यमेन शिकायतं कुर्वन्तु।`,
  UPI_PENDING: `यदि UPI-भुगतानं प्रलम्बितम् अस्ति, तर्हि तत्क्षणं पुनः भुगतानं मा कुर्वन्तु। व्यवहारस्य स्थितिं परीक्ष्य स्थितिः स्पष्टा भवितुम् प्रतीक्षताम्। ततः लाभग्राहकस्य विवरणं सत्यापयन्तु।`,

  CREDIT_CARD_DOCUMENTS: `क्रेडिट्-कार्ड् प्राप्तुं परिचय-प्रमाणं (PAN-कार्ड्, आधार-कार्ड्), वर्तमान-निवास-प्रमाणं तथा आय-प्रमाणं (यथा गत-त्रिमासस्य वेतन-पर्चिकाः, बैंक्-स्टेटमेण्ट् अथवा नवीनतमम् ITR) आवश्यकं भवितुम् अर्हति।`,
  LOAN_DOCUMENTS: `ऋण-आवेदनाय सामान्यतः परिचय-प्रमाणं (आधार, PAN), निवास-प्रमाणं, गत-षड्मासानां बैंक्-स्टेटमेण्ट् तथा आय-प्रमाणं (यथा वेतन-पर्चिका, Form 16 अथवा ITR) आवश्यकम् अस्ति। वास्तविक-दस्तावेज-सूची ऋणस्य प्रकारे निर्भरति।`,

  UPI_NOT_RECEIVED: `यदि भवतः खातात् धनं निष्कासितं किन्तु प्राप्तकर्त्रा धनं न प्राप्तम्, तर्हि व्यवहार-ID सुरक्षितं स्थापयित्वा अधिकृत-UPI-अनुप्रयोगस्य विवाद अथवा शिकायत्-विकल्पं प्रयोजयन्तु।`,
  ATM_CASH_NOT_RECEIVED: `यदि ATM-यन्त्रात् नगदं न प्राप्तं किन्तु खातात् धनं निष्कासितम्, तर्हि व्यवहार-ID अथवा रसीदं सुरक्षितं स्थापयित्वा बैंक् मध्ये ATM-विवादं पञ्जीकुरुत।`,
  CARD_BLOCK: `यदि भवतः डेबिट्-कार्ड् नष्टं वा चोरितं वा अस्ति, तर्हि अधिकृत-बैंक्-माध्यमेन तत्क्षणं कार्ड् अवरोधयतु अथवा hotlist कुर्वन्तु तथा प्रतिस्थापन-कार्डाय आवेदनं कुर्वन्तु।`,
  PIN: `यदि PIN विस्मृतम् अस्ति, तर्हि अधिकृत-ATM, मोबाइल् अथवा अन्तर्जाल-बैंकिङ्ग्-माध्यमेन PIN-पुनर्स्थापन-प्रक्रियाम् अनुसरतु। स्वस्य PIN कस्यापि व्यक्तेः मा कथयतु।`,
  KYC: `KYC पूर्णं वा अद्यतनं वा कर्तुं वैध-परिचय-निवास-प्रमाणैः सह समीपस्थं SBI-शाखां गच्छतु। सुरक्षायै स्वस्य OTP अथवा PIN कस्यापि व्यक्तेः मा ददातु।`,

  NOMINEE: `नामनिर्देशितं व्यक्तिं योजयितुं वा परिवर्तयितुं वा बैंकस्य अधिकृत-प्रक्रियाम् अथवा शाखां प्रयोजयन्तु।`,
  CHEQUE: `अधिकृत-बैंकिङ्ग्-माध्यमेन चेक्-बुक् कृते आवेदनं कर्तुं शक्नोति। चेक्-पत्रे OTP, PIN अथवा प्रवेश-विवरणं कदापि मा लिखतु।`,
  CASH_DEPOSIT: `नगद्-जमायै समर्थितं शाखा-काउण्टरं अथवा नगद्-जमा-यन्त्रं प्रयोजयन्तु तथा रसीदं सुरक्षितं स्थापयन्तु।`,
  CASH_WITHDRAWAL: `ATM अथवा शाखामाध्यमेन नगदं निष्कासयितुं शक्नोति। PIN कस्यापि व्यक्तेः मा ददातु तथा व्यवहार-रसीदं सुरक्षितं स्थापयन्तु।`,
  CARD_LIMIT: `डेबिट्-कार्ड् तथा ATM-सीमाः कार्ड् अथवा खातस्य प्रकारे निर्भरन्ति। स्वस्य अधिकृत-कार्ड्-सीमां परीक्षताम्; प्रोटोटाइप् एकां सार्वत्रिक-सीमां न स्वीकरोति।`,
  TRANSFER_LIMIT: `UPI तथा धन-स्थानान्तरण-सीमाः बैंक्, खातं तथा भुगतान-पद्धतिं अनुसृत्य भिन्नाः भवितुम् अर्हन्ति। स्थानान्तरणात् पूर्वम् अधिकृत-अनुप्रयोगे वर्तमान-सीमां परीक्षताम्।`,
  CHARGES: `बैंक्-शुल्काः सेवा तथा खातस्य प्रकारे निर्भरन्ति। शुल्क-राशौ निर्भरितुं पूर्वं वर्तमानम् अधिकृत-शुल्क-सूचीं परीक्षताम्।`,
  INTEREST: `सञ्चय तथा FD-संबद्धाः ब्याज-दराः उत्पादस्य प्रकारे निर्भरन्ति तथा परिवर्तितुम् अर्हन्ति। निर्णयात् पूर्वं वर्तमानम् अधिकृतं ब्याज-दरं परीक्षताम्।`,
  FD: `Fixed Deposit मध्ये धनं चयनित-कालावधये स्थाप्यते तथा ब्याजं प्राप्यते। ब्याज-दराः तथा समयात् पूर्वं धन-निष्कासनस्य नियमाः उत्पादानुसारं भिन्नाः भवन्ति।`,
  LOAN: `YONO-अनुप्रयोगेन अथवा अन्तर्जाल-बैंकिङ्ग्-माध्यमेन Home Loan, Personal Loan, Car Loan अथवा Education Loan कृते ऑनलाइन आवेदनं कर्तुं शक्नोति। पात्रतां तथा आवश्यक-दस्तावेजानां विवरणं ज्ञातुं समीपस्थं शाखां गच्छतु।`,

  LOAN_EMI: `भवतः EMI तथा देय-तिथिः ऋण-खातस्य उपरि निर्भरति। एतत् डेमो निश्चितं EMI न कल्पयति; अधिकृत-ऋण-स्टेटमेण्ट् अथवा अनुप्रयोगे परीक्षताम्।`,
  MOBILE_BANKING: `मोबाइल् अथवा नेट्-बैंकिङ्ग् कृते केवलम् अधिकृतं बैंक्-अनुप्रयोगं वा वेबसाइट् वा प्रयोजयन्तु। अज्ञात-सङ्केतेषु प्रवेश-विवरणं मा ददातु।`,
  PASSWORD: `यदि कूटशब्दं विस्मृतवान् असि, तर्हि अधिकृत-कूटशब्द-पुनर्स्थापन-प्रक्रियाम् अनुसरतु। स्वस्य कूटशब्दं, OTP, PIN अथवा CVV कस्यापि व्यक्तेः मा ददातु।`,
  FRAUD: `अनधिकृत-व्यवहारस्य सन्दर्भे प्रभावितं कार्ड् अथवा खातं तत्क्षणं सुरक्षितं कुर्वन्तु, अधिकृत-बैंक्-माध्यमेन सूचयन्तु तथा व्यवहारस्य विवरणं सुरक्षितं स्थापयन्तु। OTP अथवा PIN कस्यापि व्यक्तेः मा ददातु।`,
  COMPLAINT: `शिकायतं पञ्जीकर्तुं अधिकृत-बैंक्-ग्राहकसेवा-माध्यमं अथवा शाखां प्रयोजयन्तु। शिकायत-सन्दर्भ-सङ्ख्यां सुरक्षितं स्थापयन्तु।`,
  ACCOUNT_STATUS: `डेमो-खातस्य स्थितिः Active अस्ति। वास्तविक-खातस्य स्थितिं अधिकृत-बैंकिङ्ग्-माध्यमेन परीक्षताम्।`,
  BANK_DETAILS: `एतत् प्रोटोटाइप् खातेषु, भुगतानेषु, कार्ड्-सेवासु, KYC, शाखासु तथा ग्राहक-सुरक्षायां SBI-वाणी-बैंकिङ्ग्-प्रयोगान् प्रदर्शयति।`,
  HELP: `भवान् शेषधनम्, खाता-सङ्ख्याम्, मिनी-स्टेटमेण्ट्, शाखाः/ATM, IFSC, बैंक्-समयम्, न्यूनतम/अधिकतम-शेषधनम्, UPI-विफलता/प्रलम्बनम्, नष्ट-कार्ड्, PIN, KYC, नामनिर्देशित-व्यक्ति, चेक्, नगद्-जमा/निष्कासनम्, सीमाः, शुल्कानि, ब्याजम्, FD, ऋणम्, EMI, मोबाइल्-बैंकिङ्ग्, कूटशब्दम्, कपटं तथा शिकायतं विषये पृच्छितुं शक्नोति।`,
  UNKNOWN_INTENT: `अहं भवतः प्रश्नं पूर्णतया अवगन्तुं न शक्नोमि। “मम शेषधनं कियत् अस्ति?”, “मम UPI-भुगतानं प्रलम्बितम् अस्ति”, “मम कार्ड् नष्टम् अस्ति” अथवा “समीपस्थं ATM कुत्र अस्ति?” इत्यादिभिः सरलैः शब्दैः पृच्छतु।`
},
  sat: {
  CHECK_BALANCE: `आमाक् डेमो सेविंग्स खाता रे उपलब्ध बैलेंस ₹12,500 ताहेंना। नोवा प्रोटोटाइप ला़गित् मॉक डाटा काना।`,
  CREDIT_CARD_APPLICATION: `क्रेडिट कार्ड ला़गित् आवेदन दो YONO ऐप या इंटरनेट बैंकिंग दाराय ते ऑनलाइन काते हुय दाड़ेयाक्। आम आमदानी आर चिनहाप प्रमाण सांव नाड़े शाखा तेयाक् मे।`,
  DEBIT_CARD_APPLICATION: `नावा डेबिट कार्ड ला़गित् YONO ऐप या इंटरनेट बैंकिंग रे लॉग-इन काते 'Card Services' रे बिनती जमा मे। आम आपनार शाखा रे जाव मे तेयाक् आवेदन दो काते हुय दाड़ेयाक्।`,

  ACCOUNT_NUMBER: `आमाक् डेमो खाता रेयाक् मुचात् चार अंक 1234 काना। सुरक्षाक् ला़गित् पुरा खाता नंबर दो नाक् तेयाक् नोहोरोक् काना।`,
  MINI_STATEMENT: `नावा लेन-देन: 14 अगस्त ₹5,000 नगद जमा, 12 अगस्त ₹500 UPI भुगतान आर 10 अगस्त ₹2,000 ATM ते नगद ओडोक्।`,
  BANK_TIMINGS: `नोवा डेमो ला़गित् शाखा रेयाक् समाय प्रातः 10 बाजे खोन संध्या 4 बाजे धाव ताहेंना। छुट्टी दिन रे समाय दो बदल हुय दाड़ेयाक्।`,
  NEARBY_BRANCH: `नोवा प्रोटोटाइप डेमो रे आमाक् नाड़े शाखा Civil Lines, Prayagraj रे देखावोक् काना। असली दूरी आर लाइव ट्रैकिंग ला़गित् मैप API आर लोकेशन अनुमति दाड़कार।`,

  DEBIT_CARD_DOCUMENTS: `साधारण ते, जुदी आमाक् बैंक खाता पुरा KYC अपडेट ताहेंना, डेबिट कार्ड ला़गित् अलग कागोज दाड़कार नोक् आ। नावा खाता ला़गित् आम पहचान प्रमाण (Aadhaar, PAN) आर ठिकाना प्रमाण दो जोमोक् काना।`,
  KYC_DOCUMENTS: `KYC पूरा ला़गित् वैध पहचान प्रमाण (जेमोन Aadhaar Card, PAN Card, Voter ID या Passport) आर नावा ठिकाना प्रमाण दाड़कार। असली कागोज आर तिनाक् नकल सांव नाड़े शाखा ते जाव मे।`,

  ATM: `डेमो रे Civil Lines, Prayagraj रे SBI ATM देखावोक् काना। असली ATM खोज ला़गित् लोकेशन अनुमति दाड़कार।`,
  IFSC: `प्रोटोटाइप रे डेमो IFSC SBIN0000000 बेभारोक् काना। असली पैसा ट्रांसफर ला़गित् आपनार शाखा रेयाक् अधिकृत IFSC सदाय बेभार मे।`,
  ACCOUNT_TYPE: `नोवा प्रोटोटाइप रे डेमो Savings Account बेभारोक् काना।`,
  ACCOUNT_OPENING: `नावा खाता खोल ला़गित् वैध पहचान प्रमाण (जेमोन Aadhaar Card, PAN या Passport) आर नावा ठिकाना प्रमाण दाड़कार। असली कागोज आर नकल सांव नाड़े शाखा ते जाव मे।`,
  HOLIDAY_BANK: `SBI बैंक शाखा सोमाबार आर हरेक माह रे दोसर आर चउठ शनीबार रे बोंद ताहेंना। पूरा सार्वजनिक, राष्ट्रीय आर क्षेत्रीय छुट्टी सूची ला़गित् SBI रे अधिकृत 'Holiday Calendar' जोम मे। तिहार रेयाक् तारीख राज्य अनुसारे अलग हुय दाड़ेयाक्।`,

  MAX_BALANCE: `साबेन SBI खाता ला़गित् एके सार्वभौमिक अधिकतम बैलेंस बानुक् आ। नोवा खाता रेयाक् प्रकार आर नियम उपेर निर्भरोक् काना। वॉइस असिस्टेंट तेयाक् ठोस रकम रे भरोसा मा मे।`,
  MINIMUM_BALANCE: `न्यूनतम बैलेंस रेयाक् नियम खाता रेयाक् प्रकार उपेर निर्भरोक् काना। आपनार Savings Product रेयाक् अधिकृत नियम जोम मे।`,
  UPI_FAILED: `जुदी UPI भुगतान असफल आकाना, पहिले लेन-देन रेयाक् स्थिति आर खाता खोन पैसा कट आकाना चेका मे। Transaction ID जतन मे आर दाड़कार होले अधिकृत UPI या बैंक माध्यम ते शिकायत जमा मे।`,
  UPI_PENDING: `जुदी UPI भुगतान pending मे, तुरन्त दोबारा भुगतान मा मे। लेन-देन स्थिति चेका मे आर स्थिति साफ होवोक् रे पाछे प्राप्तकर्ता केयाक् पुष्टि मे।`,

  CREDIT_CARD_DOCUMENTS: `क्रेडिट कार्ड ला़गित् पहचान प्रमाण (PAN Card, Aadhaar Card), नावा ठिकाना प्रमाण आर आमदानी प्रमाण (जेमोन आखिरी 3 माह रेयाक् salary slips, bank statements या नावा ITR) दाड़कार हुय दाड़ेयाक्।`,
  LOAN_DOCUMENTS: `लोन आवेदन ला़गित् साधारण ते पहचान प्रमाण (Aadhaar, PAN), ठिकाना प्रमाण, आखिरी 6 माह रेयाक् bank statement आर आमदानी प्रमाण (salary slips, Form 16 या ITR) दाड़कार। सही कागोज सूची लोन रेयाक् प्रकार उपेर निर्भरोक् काना।`,

  UPI_NOT_RECEIVED: `जुदी आमाक् खाता खोन पैसा कट आकाना आर प्राप्तकर्ता पैसा नायाम् आकाना, Transaction ID जतन मे आर अधिकृत UPI ऐप रे dispute या complaint विकल्प बेभार मे।`,
  ATM_CASH_NOT_RECEIVED: `जुदी ATM नगद नायाम् आकाना आर खाता खोन पैसा कट आकाना, Transaction ID या रसीद जतन मे आर बैंक रे ATM dispute जमा मे।`,
  CARD_BLOCK: `जुदी आमाक् डेबिट कार्ड हाराव आकाना या चोरी आकाना, अधिकृत बैंक माध्यम ते तुरन्त कार्ड ब्लॉक या hotlist मे आर नावा कार्ड ला़गित् बिनती मे।`,
  PIN: `जुदी आम PIN बाड़ाय आकाना, अधिकृत ATM, मोबाइल या इंटरनेट बैंकिंग रे PIN reset प्रक्रिया बेभार मे। आपनार PIN दो एटाक् होड़ को मा मे।`,
  KYC: `KYC पूरा या अपडेट ला़गित् वैध पहचान आर ठिकाना प्रमाण सांव नाड़े SBI शाखा ते जाव मे। सुरक्षा ला़गित् OTP या PIN एटाक् होड़ को मा मे।`,

  NOMINEE: `Nominee जोड़ या बदल ला़गित् बैंक रेयाक् अधिकृत प्रक्रिया या शाखा बेभार मे।`,
  CHEQUE: `अधिकृत बैंकिंग माध्यम ते cheque book ला़गित् बिनती मे। Cheque रे OTP, PIN या login details काते मा ओल मे।`,
  CASH_DEPOSIT: `नगद जमा ला़गित् समर्थित शाखा counter या cash-deposit machine बेभार मे आर रसीद जतन मे।`,
  CASH_WITHDRAWAL: `ATM या शाखा खोन नगद ओडोक् काते हुय दाड़ेयाक्। PIN एटाक् होड़ को मा मे आर transaction रसीद जतन मे।`,
  CARD_LIMIT: `Debit-card आर ATM limit कार्ड या खाता रेयाक् प्रकार उपेर निर्भरोक् काना। आपनार अधिकृत card limit चेका मे; प्रोटोटाइप एके सार्वभौमिक limit मा धारेयाक्।`,
  TRANSFER_LIMIT: `UPI आर fund-transfer limit बैंक, खाता आर भुगतान तरीका अनुसारे अलग हुय दाड़ेयाक्। पैसा transfer माड़ाङ आपनार अधिकृत ऐप रे नावा limit चेका मे।`,
  CHARGES: `बैंक charge सेवा आर खाता रेयाक् प्रकार उपेर निर्भरोक् काना। Fee रकम रे भरोसा माड़ाङ नावा अधिकृत charge list चेका मे।`,
  INTEREST: `Savings आर FD interest rate product उपेर निर्भरोक् काना आर बदल हुय दाड़ेयाक्। कोनो निर्णय माड़ाङ नावा अधिकृत interest rate चेका मे।`,
  FD: `Fixed Deposit रे पैसा बेनाव मियाद ला़गित् दाड़कार मे आर interest नामा। Rate आर मियाद माड़ाङ पैसा ओडोक् रेयाक् नियम product अनुसारे अलग हुय दाड़ेयाक्।`,
  LOAN: `YONO ऐप या internet banking दाराय ते Home Loan, Personal Loan, Car Loan या Education Loan ला़गित् online आवेदन मे। योग्यता आर कागोज रेयाक् बिबरण ला़गित् नाड़े शाखा ते जाव मे।`,

  LOAN_EMI: `आमाक् EMI आर due date आमाक् loan account उपेर निर्भरोक् काना। नोवा demo ठोस EMI बनाय नाय; अधिकृत loan statement या app रे चेका मे।`,
  MOBILE_BANKING: `Mobile या net banking ला़गित् खाली अधिकृत bank app या website बेभार मे। बाड़ाय लिंक रे login details मा मे।`,
  PASSWORD: `जुदी password बाड़ाय आकाना, अधिकृत password-reset प्रक्रिया बेभार मे। Password, OTP, PIN या CVV एटाक् होड़ को मा मे।`,
  FRAUD: `जुदी unauthorized transaction आकाना, प्रभावित card या account तुरन्त सुरक्षित मे, अधिकृत bank channel ते report मे आर transaction details जतन मे। OTP या PIN एटाक् होड़ को मा मे।`,
  COMPLAINT: `Complaint जमा ला़गित् अधिकृत bank grievance/customer-care channel या शाखा बेभार मे। Complaint/reference number जतन मे।`,
  ACCOUNT_STATUS: `Demo account status Active काना। आमाक् असली account status अधिकृत banking channel ते चेका मे।`,
  BANK_DETAILS: `नोवा prototype रे SBI voice-banking दाराय account, payment, card, KYC, branch आर customer safety रेयाक् उपयोग देखावोक् काना।`,
  HELP: `आम balance, account number, mini statement, branch/ATM, IFSC, bank timing, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loan, EMI, mobile banking, password, fraud आर complaint बारे रे पुछ दाड़ेयाक्।`,
  UNKNOWN_INTENT: `आमाक् बात पुरा ते बोजा नाय दाड़ेयाक्। “मोर balance चेत् मे?”, “मोर UPI payment pending मे”, “मोर card हाराव आकाना” या “नाड़े ATM ओका रे मे?” जेमोन सरल बात ते पुछ मे।`
},
  sd: {
  CHECK_BALANCE: `توهان جي ڊيمو سيونگس اڪائونٽ ۾ موجود بيلنس ₹12,500 آهي. هي پروٽوٽائپ لاءِ فرضي ڊيٽا آهي.`,
  CREDIT_CARD_APPLICATION: `ڪريڊٽ ڪارڊ لاءِ توهان YONO ايپ يا انٽرنيٽ بئنڪنگ ذريعي آن لائن درخواست ڏئي سگهو ٿا. توهان پنهنجي آمدني ۽ سڃاڻپ جي ثبوتن سان ويجهي شاخ تي پڻ وڃي سگهو ٿا.`,
  DEBIT_CARD_APPLICATION: `نئون ڊيبٽ ڪارڊ حاصل ڪرڻ لاءِ YONO ايپ يا انٽرنيٽ بئنڪنگ ۾ لاگ ان ڪري 'Card Services' ۾ درخواست ڏيو. توهان پنهنجي هوم برانچ تي وڃي به درخواست ڏئي سگهو ٿا.`,

  ACCOUNT_NUMBER: `توهان جي ڊيمو اڪائونٽ جا آخري چار انگ 1234 آهن. سيڪيورٽي سببن جي ڪري مڪمل اڪائونٽ نمبر نه ٻڌايو ويندو.`,
  MINI_STATEMENT: `تازيون ٽرانزيڪشنون: 14 آگسٽ تي ₹5,000 نقد جمع، 12 آگسٽ تي ₹500 UPI ادائيگي، ۽ 10 آگسٽ تي ₹2,000 ATM مان ڪڍيا ويا.`,
  BANK_TIMINGS: `هن ڊيمو لاءِ برانچ جا وقت صبح 10 وڳي کان شام 4 وڳي تائين آهن. موڪلن تي وقت مختلف ٿي سگهي ٿو.`,
  NEARBY_BRANCH: `هن پروٽوٽائپ ڊيمو ۾ توهان جي ويجهي شاخ Civil Lines, Prayagraj ڏيکاري وئي آهي. حقيقي فاصلي ۽ لائيو ٽريڪنگ لاءِ ميپ API ۽ لوڪيشن جي اجازت گهربل هوندي.`,

  DEBIT_CARD_DOCUMENTS: `عام طور تي جيڪڏهن توهان جو بئنڪ اڪائونٽ مڪمل طور تي KYC اپڊيٽ ٿيل آهي ته ڊيبٽ ڪارڊ لاءِ الڳ دستاويزن جي ضرورت نه هوندي. نئين اڪائونٽ لاءِ عام سڃاڻپ جو ثبوت (Aadhaar, PAN) ۽ رهائش جو ثبوت ڪافي هوندو.`,
  KYC_DOCUMENTS: `KYC تصديق مڪمل ڪرڻ لاءِ صحيح سڃاڻپ جو ثبوت (جهڙوڪ Aadhaar Card, PAN Card, Voter ID يا Passport) ۽ موجوده پتي جو ثبوت گهربل آهي. مهرباني ڪري اصل دستاويزن ۽ انهن جون ڪاپيون کڻي ويجهي شاخ تي وڃو.`,

  ATM: `ڊيمو ۾ Civil Lines, Prayagraj ۾ SBI ATM ڏيکاريل آهي. حقيقي ATM ڳولڻ لاءِ لوڪيشن جي اجازت گهربل هوندي.`,
  IFSC: `پروٽوٽائپ ۾ ڊيمو IFSC SBIN0000000 استعمال ٿيل آهي. حقيقي منتقلي لاءِ هميشه پنهنجي شاخ جو سرڪاري IFSC استعمال ڪريو.`,
  ACCOUNT_TYPE: `هن پروٽوٽائپ ۾ ڊيمو Savings Account استعمال ٿيل آهي.`,
  ACCOUNT_OPENING: `نئون اڪائونٽ کولڻ لاءِ صحيح سڃاڻپ جو ثبوت (جهڙوڪ Aadhaar Card, PAN يا Passport) ۽ موجوده پتي جو ثبوت گهربل آهي. مهرباني ڪري اصل دستاويزن ۽ انهن جون ڪاپيون کڻي ويجهي شاخ تي وڃو.`,
  HOLIDAY_BANK: `SBI بئنڪ جون شاخون سڀني آچر ۽ هر مهيني جي ٻئي ۽ چوٿين ڇنڇر تي بند رهنديون آهن. سرڪاري، قومي ۽ علائقائي موڪلن جي مڪمل فهرست لاءِ SBI جو سرڪاري 'Holiday Calendar' ڏسو. تہوارن جون تاريخون رياست مطابق مختلف ٿي سگهن ٿيون.`,

  MAX_BALANCE: `هر SBI اڪائونٽ لاءِ هڪ مقرر وڌ ۾ وڌ بيلنس ناهي. اهو اڪائونٽ جي قسم ۽ ان جي شرطن تي منحصر آهي. وائس اسسٽنٽ جي ٻڌايل ڪنهن مقرر رقم تي ڀروسو نه ڪريو.`,
  MINIMUM_BALANCE: `گھٽ ۾ گھٽ بيلنس جا ضابطا اڪائونٽ جي قسم تي منحصر آهن. پنهنجي Savings Product جون سرڪاري شرطون چيڪ ڪريو.`,
  UPI_FAILED: `جيڪڏهن UPI ادائيگي ناڪام ٿي وئي آهي، ته پهريان ٽرانزيڪشن جي حالت ۽ اهو چيڪ ڪريو ته توهان جي اڪائونٽ مان رقم ڪٽي وئي آهي يا نه. Transaction ID محفوظ رکو ۽ ضرورت هجي ته سرڪاري UPI يا بئنڪ چينل ذريعي شڪايت ڪريو.`,
  UPI_PENDING: `جيڪڏهن UPI ادائيگي pending آهي ته فوري طور ٻيهر ادائيگي نه ڪريو. ٽرانزيڪشن جي حالت چيڪ ڪريو ۽ حالت واضح ٿيڻ کان پوءِ وصول ڪندڙ جي تصديق ڪريو.`,

  CREDIT_CARD_DOCUMENTS: `ڪريڊٽ ڪارڊ لاءِ سڃاڻپ جو ثبوت (PAN Card, Aadhaar Card)، موجوده پتي جو ثبوت ۽ آمدني جو ثبوت (جهڙوڪ گذريل 3 مهينن جون salary slips، bank statements يا تازو ITR) گهربل ٿي سگهي ٿو.`,
  LOAN_DOCUMENTS: `قرض جي درخواست لاءِ عام طور سڃاڻپ جو ثبوت (Aadhaar, PAN)، پتي جو ثبوت، گذريل 6 مهينن جون bank statements ۽ آمدني جو ثبوت (salary slips، Form 16 يا ITR) گهربل هوندو. صحيح دستاويزن جي فهرست قرض جي قسم تي منحصر آهي.`,

  UPI_NOT_RECEIVED: `جيڪڏهن توهان جي اڪائونٽ مان رقم ڪٽي وئي آهي پر وصول ڪندڙ کي رقم نه ملي آهي، ته Transaction ID محفوظ رکو ۽ سرڪاري UPI ايپ ۾ dispute يا complaint جو اختيار استعمال ڪريو.`,
  ATM_CASH_NOT_RECEIVED: `جيڪڏهن ATM مان نقد رقم نه نڪتي پر توهان جي اڪائونٽ مان رقم ڪٽي وئي، ته Transaction ID يا رسيد محفوظ رکو ۽ بئنڪ وٽ ATM dispute داخل ڪريو.`,
  CARD_BLOCK: `جيڪڏهن توهان جو ڊيبٽ ڪارڊ گم يا چوري ٿي ويو آهي، ته سرڪاري بئنڪ چينل ذريعي فوري طور ڪارڊ بلاڪ يا hotlist ڪريو ۽ متبادل ڪارڊ لاءِ درخواست ڏيو.`,
  PIN: `جيڪڏهن توهان PIN وساري ڇڏيو آهي ته سرڪاري ATM، موبائل يا انٽرنيٽ بئنڪنگ ذريعي PIN reset جو عمل استعمال ڪريو. پنهنجو PIN ڪنهن سان به شيئر نه ڪريو.`,
  KYC: `KYC مڪمل يا اپڊيٽ ڪرڻ لاءِ صحيح سڃاڻپ ۽ پتي جي ثبوتن سان ويجهي SBI شاخ تي وڃو. سيڪيورٽي لاءِ پنهنجو OTP يا PIN ڪنهن سان به شيئر نه ڪريو.`,

  NOMINEE: `Nominee شامل ڪرڻ يا تبديل ڪرڻ لاءِ بئنڪ جو سرڪاري عمل يا شاخ استعمال ڪريو.`,
  CHEQUE: `توهان سرڪاري بئنڪنگ چينل ذريعي cheque book لاءِ درخواست ڏئي سگهو ٿا. چيڪ تي ڪڏهن به OTP، PIN يا login details نه لکو.`,
  CASH_DEPOSIT: `نقد جمع ڪرائڻ لاءِ موجود شاخ ڪائونٽر يا cash-deposit machine استعمال ڪريو ۽ رسيد محفوظ رکو.`,
  CASH_WITHDRAWAL: `توهان ATM يا شاخ مان نقد رقم ڪڍي سگهو ٿا. پنهنجو PIN ڪنهن سان شيئر نه ڪريو ۽ ٽرانزيڪشن جي رسيد محفوظ رکو.`,
  CARD_LIMIT: `ڊيبٽ ڪارڊ ۽ ATM جون حدون ڪارڊ يا اڪائونٽ جي قسم تي منحصر آهن. پنهنجي سرڪاري ڪارڊ حد چيڪ ڪريو؛ پروٽوٽائپ ڪنهن هڪ عام حد کي فرض نٿو ڪري.`,
  TRANSFER_LIMIT: `UPI ۽ فنڊ ٽرانسفر جون حدون بئنڪ، اڪائونٽ ۽ ادائيگي جي طريقي مطابق مختلف ٿي سگهن ٿيون. ٽرانسفر کان اڳ پنهنجي سرڪاري ايپ ۾ موجوده حد چيڪ ڪريو.`,
  CHARGES: `بئنڪ جا چارجز سروس ۽ اڪائونٽ جي قسم تي منحصر آهن. ڪنهن فيس جي رقم تي ڀروسو ڪرڻ کان اڳ موجوده سرڪاري چارج لسٽ چيڪ ڪريو.`,
  INTEREST: `Savings ۽ FD جون سود جون شرحون پراڊڪٽ تي منحصر آهن ۽ تبديل ٿي سگهن ٿيون. فيصلو ڪرڻ کان اڳ موجوده سرڪاري سود جي شرح چيڪ ڪريو.`,
  FD: `Fixed Deposit ۾ رقم چونڊيل مدت لاءِ رکي ويندي آهي ۽ ان تي سود ملندو آهي. شرحون ۽ وقت کان اڳ رقم ڪڍڻ جا ضابطا پراڊڪٽ مطابق مختلف هوندا آهن.`,
  LOAN: `توهان YONO ايپ يا انٽرنيٽ بئنڪنگ ذريعي Home Loan، Personal Loan، Car Loan يا Education Loan لاءِ آن لائن درخواست ڏئي سگهو ٿا. اهليت ۽ دستاويزن جي تفصيل لاءِ ويجهي شاخ تي وڃو.`,

  LOAN_EMI: `توهان جي EMI ۽ due date توهان جي loan account تي منحصر آهي. هي ڊيمو ڪا مقرر EMI فرض نٿو ڪري؛ سرڪاري loan statement يا ايپ ۾ چيڪ ڪريو.`,
  MOBILE_BANKING: `موبائل يا نيٽ بئنڪنگ لاءِ صرف سرڪاري بئنڪ ايپ يا ويب سائيٽ استعمال ڪريو. اڻڄاتل لنڪن تي login details داخل نه ڪريو.`,
  PASSWORD: `جيڪڏهن توهان پاسورڊ وساري ڇڏيو آهي ته سرڪاري password-reset عمل استعمال ڪريو. پنهنجو password، OTP، PIN يا CVV ڪنهن سان به شيئر نه ڪريو.`,
  FRAUD: `غير مجاز ٽرانزيڪشن جي صورت ۾ متاثر ٿيل ڪارڊ يا اڪائونٽ کي فوري طور محفوظ ڪريو، سرڪاري بئنڪ چينل ذريعي رپورٽ ڪريو ۽ ٽرانزيڪشن جا تفصيل محفوظ رکو. OTP يا PIN ڪنهن سان به شيئر نه ڪريو.`,
  COMPLAINT: `شڪايت داخل ڪرڻ لاءِ سرڪاري بئنڪ grievance/customer-care چينل يا شاخ استعمال ڪريو. شڪايت يا reference number محفوظ رکو.`,
  ACCOUNT_STATUS: `ڊيمو اڪائونٽ جي حالت Active آهي. پنهنجي حقيقي اڪائونٽ جي حالت سرڪاري بئنڪنگ چينل ذريعي چيڪ ڪريو.`,
  BANK_DETAILS: `هي پروٽوٽائپ SBI voice-banking جا استعمال ڏيکاري ٿو، جن ۾ اڪائونٽس، ادائيگيون، ڪارڊ، KYC، شاخون ۽ گراهڪ جي حفاظت شامل آهن.`,
  HELP: `توهان بيلنس، اڪائونٽ نمبر، mini statement، شاخون/ATM، IFSC، بئنڪ جا وقت، minimum/maximum balance، UPI failed/pending، گم ٿيل ڪارڊ، PIN، KYC، nominee، cheque، cash deposit/withdrawal، limits، charges، interest، FD، loans، EMI، mobile banking، password، fraud ۽ complaints بابت پڇي سگهو ٿا.`,
  UNKNOWN_INTENT: `مان توهان جو سوال مڪمل طور سمجهي نه سگهيس. سادن لفظن ۾ پڇو، جهڙوڪ “منهنجو بيلنس ڪيترو آهي؟”، “منهنجي UPI ادائيگي pending آهي”، “منهنجو ڪارڊ گم ٿي ويو آهي”، يا “ويجهي ATM ڪٿي آهي؟”`
},
  ta: {
  CHECK_BALANCE: `உங்கள் டெமோ சேமிப்பு கணக்கில் உள்ள இருப்புத் தொகை ₹12,500. இது இந்த prototype-க்காக பயன்படுத்தப்படும் mock data.`,
  CREDIT_CARD_APPLICATION: `கிரெடிட் கார்டுக்கு விண்ணப்பிக்க YONO செயலி அல்லது இணைய வங்கி சேவை மூலம் ஆன்லைனில் விண்ணப்பிக்கலாம். வருமானம் மற்றும் அடையாளச் சான்றுகளுடன் அருகிலுள்ள கிளைக்கும் செல்லலாம்.`,
  DEBIT_CARD_APPLICATION: `புதிய டெபிட் கார்டுக்கு விண்ணப்பிக்க YONO செயலி அல்லது இணைய வங்கியில் உள்நுழைந்து 'Card Services' பகுதியில் கோரிக்கையைச் சமர்ப்பிக்கலாம். உங்கள் வங்கிக் கிளையிலும் விண்ணப்பிக்கலாம்.`,

  ACCOUNT_NUMBER: `உங்கள் டெமோ கணக்கின் கடைசி நான்கு இலக்கங்கள் 1234. பாதுகாப்பு காரணங்களுக்காக முழு கணக்கு எண்ணும் கூறப்படாது.`,
  MINI_STATEMENT: `சமீபத்திய பரிவர்த்தனைகள்: ஆகஸ்ட் 14 அன்று ₹5,000 ரொக்க வைப்பு, ஆகஸ்ட் 12 அன்று ₹500 UPI கட்டணம், ஆகஸ்ட் 10 அன்று ₹2,000 ATM பணம் எடுத்தல்.`,
  BANK_TIMINGS: `இந்த டெமோவில் வங்கிக் கிளை நேரம் காலை 10 மணி முதல் மாலை 4 மணி வரை. விடுமுறை நாட்களில் நேரம் மாறுபடலாம்.`,
  NEARBY_BRANCH: `இந்த prototype டெமோவில் உங்கள் அருகிலுள்ள கிளை Civil Lines, Prayagraj எனக் காட்டப்படுகிறது. உண்மையான தூரம் மற்றும் நேரடி கண்காணிப்புக்கு map API மற்றும் location permission தேவைப்படும்.`,

  DEBIT_CARD_DOCUMENTS: `உங்கள் வங்கிக் கணக்கு முழுமையாக KYC புதுப்பிக்கப்பட்டிருந்தால், பொதுவாக டெபிட் கார்டுக்கு தனி ஆவணங்கள் தேவையில்லை. புதிய கணக்கிற்கு Aadhaar, PAN போன்ற அடையாளச் சான்றும் முகவரி சான்றும் போதுமானவை.`,
  KYC_DOCUMENTS: `KYC சரிபார்ப்பை முடிக்க செல்லுபடியாகும் அடையாளச் சான்று (Aadhaar Card, PAN Card, Voter ID அல்லது Passport போன்றவை) மற்றும் தற்போதைய முகவரி சான்று தேவை. அசல் ஆவணங்கள் மற்றும் அவற்றின் நகல்களுடன் அருகிலுள்ள கிளைக்குச் செல்லவும்.`,

  ATM: `டெமோவில் Civil Lines, Prayagraj பகுதியில் உள்ள SBI ATM காட்டப்படுகிறது. உண்மையான ATM-ஐக் கண்டறிய location permission தேவைப்படும்.`,
  IFSC: `இந்த prototype-ல் demo IFSC SBIN0000000 பயன்படுத்தப்படுகிறது. உண்மையான பணப் பரிமாற்றத்திற்கு உங்கள் கிளையின் அதிகாரப்பூர்வ IFSC-ஐ எப்போதும் பயன்படுத்தவும்.`,
  ACCOUNT_TYPE: `இந்த prototype-ல் demo Savings Account பயன்படுத்தப்படுகிறது.`,
  ACCOUNT_OPENING: `புதிய கணக்கைத் திறக்க செல்லுபடியாகும் அடையாளச் சான்று (Aadhaar Card, PAN அல்லது Passport போன்றவை) மற்றும் தற்போதைய முகவரி சான்று தேவை. அசல் ஆவணங்கள் மற்றும் அவற்றின் நகல்களுடன் அருகிலுள்ள கிளைக்குச் செல்லவும்.`,
  HOLIDAY_BANK: `SBI வங்கிக் கிளைகள் அனைத்து ஞாயிற்றுக்கிழமைகளிலும் ஒவ்வொரு மாதத்தின் இரண்டாவது மற்றும் நான்காவது சனிக்கிழமைகளிலும் மூடப்பட்டிருக்கும். பொது, தேசிய மற்றும் பிராந்திய விடுமுறைகளின் முழுப் பட்டியலுக்கு SBI-யின் அதிகாரப்பூர்வ 'Holiday Calendar'-ஐப் பார்க்கவும். பண்டிகை தேதிகள் மாநிலத்திற்கு மாநிலம் மாறுபடலாம்.`,

  MAX_BALANCE: `ஒவ்வொரு SBI கணக்கிற்கும் ஒரே மாதிரியான அதிகபட்ச இருப்புத் தொகை இல்லை. இது கணக்கு வகை மற்றும் அதன் விதிமுறைகளைப் பொறுத்தது. Voice assistant கூறும் ஒரு குறிப்பிட்ட தொகையை மட்டும் நம்ப வேண்டாம்.`,
  MINIMUM_BALANCE: `குறைந்தபட்ச இருப்புத் தொகை விதிகள் கணக்கு வகையைப் பொறுத்தது. உங்கள் குறிப்பிட்ட savings product-ன் அதிகாரப்பூர்வ விதிமுறைகளைச் சரிபார்க்கவும்.`,
  UPI_FAILED: `UPI கட்டணம் தோல்வியடைந்தால், முதலில் பரிவர்த்தனை நிலையைச் சரிபார்த்து, உங்கள் கணக்கிலிருந்து பணம் பிடித்ததா என்பதைப் பார்க்கவும். Transaction ID-ஐ வைத்துக்கொண்டு தேவையானால் அதிகாரப்பூர்வ UPI அல்லது வங்கி வழியாக புகார் அளிக்கவும்.`,
  UPI_PENDING: `UPI கட்டணம் pending நிலையில் இருந்தால் உடனடியாக மீண்டும் பணம் செலுத்த வேண்டாம். பரிவர்த்தனை நிலையைச் சரிபார்த்து, நிலை தெளிவான பிறகு பெறுநரைச் சரிபார்க்கவும்.`,

  CREDIT_CARD_DOCUMENTS: `கிரெடிட் கார்டுக்கு அடையாளச் சான்று (PAN Card, Aadhaar Card), தற்போதைய முகவரி சான்று மற்றும் வருமானச் சான்று (கடந்த 3 மாத salary slips, bank statements அல்லது சமீபத்திய ITR போன்றவை) தேவைப்படலாம்.`,
  LOAN_DOCUMENTS: `கடன் விண்ணப்பத்திற்கு பொதுவாக அடையாளச் சான்று (Aadhaar, PAN), முகவரி சான்று, கடந்த 6 மாத bank statements மற்றும் வருமானச் சான்று (salary slips, Form 16 அல்லது ITR போன்றவை) தேவைப்படும். சரியான ஆவணப் பட்டியல் கடன் வகையைப் பொறுத்தது.`,

  UPI_NOT_RECEIVED: `உங்கள் கணக்கிலிருந்து பணம் பிடித்துக்கொள்ளப்பட்டும் பெறுநருக்கு பணம் கிடைக்கவில்லை என்றால், Transaction ID-ஐ வைத்துக்கொண்டு அதிகாரப்பூர்வ UPI செயலியில் dispute அல்லது complaint விருப்பத்தைப் பயன்படுத்தவும்.`,
  ATM_CASH_NOT_RECEIVED: `ATM பணம் வழங்காமல் உங்கள் கணக்கிலிருந்து பணம் பிடித்திருந்தால், Transaction ID அல்லது ரசீதை வைத்துக்கொண்டு வங்கியில் ATM dispute பதிவு செய்யவும்.`,
  CARD_BLOCK: `உங்கள் டெபிட் கார்டு தொலைந்துவிட்டாலோ திருடப்பட்டாலோ, அதிகாரப்பூர்வ வங்கி வழியாக உடனடியாக கார்டை block அல்லது hotlist செய்து, மாற்று கார்டுக்கு விண்ணப்பிக்கவும்.`,
  PIN: `உங்கள் PIN மறந்துவிட்டால், அதிகாரப்பூர்வ ATM, mobile அல்லது internet banking மூலம் PIN reset செயல்முறையைப் பயன்படுத்தவும். உங்கள் PIN-ஐ யாரிடமும் பகிர வேண்டாம்.`,
  KYC: `KYC-ஐ முடிக்க அல்லது புதுப்பிக்க, செல்லுபடியாகும் அடையாள மற்றும் முகவரி சான்றுகளுடன் அருகிலுள்ள SBI கிளைக்குச் செல்லவும். பாதுகாப்பிற்காக உங்கள் OTP அல்லது PIN-ஐ யாரிடமும் பகிர வேண்டாம்.`,

  NOMINEE: `Nominee-ஐ சேர்க்க அல்லது மாற்ற வங்கியின் அதிகாரப்பூர்வ நடைமுறை அல்லது கிளையைப் பயன்படுத்தவும்.`,
  CHEQUE: `அதிகாரப்பூர்வ வங்கி வழியாக cheque book-க்கு விண்ணப்பிக்கலாம். Cheque-ல் OTP, PIN அல்லது login details-ஐ ஒருபோதும் எழுத வேண்டாம்.`,
  CASH_DEPOSIT: `ரொக்கத்தைச் செலுத்த ஆதரிக்கப்படும் கிளை counter அல்லது cash-deposit machine-ஐ பயன்படுத்தி ரசீதை வைத்துக்கொள்ளவும்.`,
  CASH_WITHDRAWAL: `ATM அல்லது கிளை மூலம் ரொக்கத்தை எடுத்துக்கொள்ளலாம். உங்கள் PIN-ஐ யாரிடமும் பகிர வேண்டாம் மற்றும் பரிவர்த்தனை ரசீதை வைத்துக்கொள்ளவும்.`,
  CARD_LIMIT: `டெபிட் கார்டு மற்றும் ATM வரம்புகள் கார்டு அல்லது கணக்கு வகையைப் பொறுத்தது. உங்கள் அதிகாரப்பூர்வ கார்டு வரம்பைச் சரிபார்க்கவும்; prototype எந்த ஒரு பொதுவான வரம்பையும் கருதவில்லை.`,
  TRANSFER_LIMIT: `UPI மற்றும் fund-transfer வரம்புகள் வங்கி, கணக்கு மற்றும் பணம் செலுத்தும் முறையைப் பொறுத்து மாறுபடலாம். பணப் பரிமாற்றத்திற்கு முன் உங்கள் அதிகாரப்பூர்வ செயலியில் தற்போதைய வரம்பைச் சரிபார்க்கவும்.`,
  CHARGES: `வங்கி கட்டணங்கள் சேவை மற்றும் கணக்கு வகையைப் பொறுத்தது. கட்டணத் தொகையை நம்புவதற்கு முன் தற்போதைய அதிகாரப்பூர்வ கட்டணப் பட்டியலைச் சரிபார்க்கவும்.`,
  INTEREST: `Savings மற்றும் FD வட்டி விகிதங்கள் product-ஐப் பொறுத்தது மற்றும் மாறக்கூடும். முடிவு எடுப்பதற்கு முன் தற்போதைய அதிகாரப்பூர்வ வட்டி விகிதத்தைச் சரிபார்க்கவும்.`,
  FD: `Fixed Deposit-ல் பணம் தேர்ந்தெடுக்கப்பட்ட காலத்திற்கு வைக்கப்பட்டு வட்டி வழங்கப்படும். வட்டி விகிதங்கள் மற்றும் முன்கூட்டியே பணம் எடுப்பதற்கான விதிகள் product-ஐப் பொறுத்து மாறுபடும்.`,
  LOAN: `YONO செயலி அல்லது internet banking மூலம் Home Loan, Personal Loan, Car Loan அல்லது Education Loan-க்கு ஆன்லைனில் விண்ணப்பிக்கலாம். தகுதி மற்றும் தேவையான ஆவணங்கள் குறித்து அறிய அருகிலுள்ள கிளைக்குச் செல்லவும்.`,

  LOAN_EMI: `உங்கள் EMI மற்றும் due date உங்கள் loan account-ஐப் பொறுத்தது. இந்த டெமோ ஒரு குறிப்பிட்ட EMI-ஐ உருவாக்காது; அதிகாரப்பூர்வ loan statement அல்லது app-ல் சரிபார்க்கவும்.`,
  MOBILE_BANKING: `Mobile அல்லது net banking-க்கு அதிகாரப்பூர்வ வங்கி app அல்லது website-ஐ மட்டும் பயன்படுத்தவும். தெரியாத links-ல் login details-ஐ உள்ளிட வேண்டாம்.`,
  PASSWORD: `Password மறந்துவிட்டால் அதிகாரப்பூர்வ password-reset முறையைப் பயன்படுத்தவும். உங்கள் password, OTP, PIN அல்லது CVV-ஐ யாரிடமும் பகிர வேண்டாம்.`,
  FRAUD: `அங்கீகரிக்கப்படாத பரிவர்த்தனை ஏற்பட்டால், பாதிக்கப்பட்ட card அல்லது account-ஐ உடனடியாகப் பாதுகாத்து, அதிகாரப்பூர்வ வங்கி வழியாகப் புகாரளித்து, பரிவர்த்தனை விவரங்களை வைத்துக்கொள்ளவும். OTP அல்லது PIN-ஐ யாரிடமும் பகிர வேண்டாம்.`,
  COMPLAINT: `புகார் அளிக்க அதிகாரப்பூர்வ வங்கி grievance/customer-care channel அல்லது கிளையைப் பயன்படுத்தவும். Complaint/reference number-ஐ வைத்துக்கொள்ளவும்.`,
  ACCOUNT_STATUS: `டெமோ கணக்கின் நிலை Active. உங்கள் உண்மையான கணக்கின் நிலையை அதிகாரப்பூர்வ வங்கி வழியாகச் சரிபார்க்கவும்.`,
  BANK_DETAILS: `இந்த prototype, accounts, payments, cards, KYC, branches மற்றும் customer safety தொடர்பான SBI voice-banking பயன்பாடுகளை демонstrates செய்கிறது.`,
  HELP: `Balance, account number, mini statement, branches/ATMs, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loans, EMI, mobile banking, password, fraud மற்றும் complaints குறித்து நீங்கள் கேட்கலாம்.`,
  UNKNOWN_INTENT: `உங்கள் கேள்வியை முழுமையாகப் புரிந்துகொள்ள முடியவில்லை. “என் balance எவ்வளவு?”, “என் UPI payment pending-ல் உள்ளது”, “என் card தொலைந்துவிட்டது” அல்லது “அருகிலுள்ள ATM எங்கே?” போன்ற எளிய வார்த்தைகளில் கேட்கவும்.`
},
  te: {
  CHECK_BALANCE: `మీ డెమో సేవింగ్స్ ఖాతాలో అందుబాటులో ఉన్న బ్యాలెన్స్ ₹12,500. ఇది ప్రోటోటైప్ కోసం ఉపయోగిస్తున్న మాక్ డేటా.`,
  CREDIT_CARD_APPLICATION: `క్రెడిట్ కార్డ్ కోసం YONO యాప్ లేదా ఇంటర్నెట్ బ్యాంకింగ్ ద్వారా ఆన్‌లైన్‌లో దరఖాస్తు చేసుకోవచ్చు. మీ ఆదాయం మరియు గుర్తింపు పత్రాలతో సమీపంలోని బ్రాంచ్‌కు కూడా వెళ్లవచ్చు.`,
  DEBIT_CARD_APPLICATION: `కొత్త డెబిట్ కార్డ్ కోసం YONO యాప్ లేదా ఇంటర్నెట్ బ్యాంకింగ్‌లో లాగిన్ అయి 'Card Services'లో అభ్యర్థన సమర్పించండి. మీ హోమ్ బ్రాంచ్‌లో కూడా దరఖాస్తు చేసుకోవచ్చు.`,

  ACCOUNT_NUMBER: `మీ డెమో ఖాతా చివరి నాలుగు అంకెలు 1234. భద్రత కారణాల వల్ల పూర్తి ఖాతా నంబర్ చెప్పబడదు.`,
  MINI_STATEMENT: `ఇటీవలి లావాదేవీలు: ఆగస్టు 14న ₹5,000 నగదు డిపాజిట్, ఆగస్టు 12న ₹500 UPI చెల్లింపు, ఆగస్టు 10న ₹2,000 ATM నగదు ఉపసంహరణ.`,
  BANK_TIMINGS: `ఈ డెమో కోసం బ్యాంక్ బ్రాంచ్ సమయం ఉదయం 10 గంటల నుండి సాయంత్రం 4 గంటల వరకు. సెలవు రోజుల్లో సమయం మారవచ్చు.`,
  NEARBY_BRANCH: `ఈ ప్రోటోటైప్ డెమోలో మీకు సమీపంలోని బ్రాంచ్ Civil Lines, Prayagrajగా చూపబడుతోంది. నిజమైన దూరం మరియు లైవ్ ట్రాకింగ్ కోసం మ్యాప్ API మరియు లొకేషన్ అనుమతి అవసరం.`,

  DEBIT_CARD_DOCUMENTS: `మీ బ్యాంక్ ఖాతా పూర్తిగా KYC అప్‌డేట్ అయి ఉంటే సాధారణంగా డెబిట్ కార్డ్ కోసం ప్రత్యేక పత్రాలు అవసరం లేదు. కొత్త ఖాతా కోసం Aadhaar, PAN వంటి గుర్తింపు పత్రం మరియు చిరునామా రుజువు సరిపోతాయి.`,
  KYC_DOCUMENTS: `KYC ధృవీకరణ పూర్తి చేయడానికి చెల్లుబాటు అయ్యే గుర్తింపు పత్రం (Aadhaar Card, PAN Card, Voter ID లేదా Passport వంటివి) మరియు ప్రస్తుత చిరునామా రుజువు అవసరం. అసలు పత్రాలు మరియు వాటి కాపీలతో సమీపంలోని బ్రాంచ్‌కు వెళ్లండి.`,

  ATM: `డెమోలో Civil Lines, Prayagrajలోని SBI ATM చూపబడుతోంది. నిజమైన ATMను కనుగొనడానికి లొకేషన్ అనుమతి అవసరం.`,
  IFSC: `ఈ ప్రోటోటైప్‌లో డెమో IFSC SBIN0000000 ఉపయోగించబడింది. నిజమైన బదిలీ కోసం ఎల్లప్పుడూ మీ బ్రాంచ్‌కు సంబంధించిన అధికారిక IFSCను ఉపయోగించండి.`,
  ACCOUNT_TYPE: `ఈ ప్రోటోటైప్‌లో డెమో Savings Account ఉపయోగించబడింది.`,
  ACCOUNT_OPENING: `కొత్త ఖాతా తెరవడానికి చెల్లుబాటు అయ్యే గుర్తింపు పత్రం (Aadhaar Card, PAN లేదా Passport వంటివి) మరియు ప్రస్తుత చిరునామా రుజువు అవసరం. అసలు పత్రాలు మరియు వాటి కాపీలతో సమీపంలోని బ్రాంచ్‌కు వెళ్లండి.`,
  HOLIDAY_BANK: `SBI బ్యాంక్ బ్రాంచ్‌లు అన్ని ఆదివారాలు మరియు ప్రతి నెల రెండవ, నాల్గవ శనివారాల్లో మూసివేయబడతాయి. ప్రభుత్వ, జాతీయ మరియు ప్రాంతీయ సెలవుల పూర్తి జాబితా కోసం SBI అధికారిక 'Holiday Calendar'ను చూడండి. పండుగ తేదీలు రాష్ట్రాన్ని బట్టి మారవచ్చు.`,

  MAX_BALANCE: `ప్రతి SBI ఖాతాకు ఒకే విధమైన గరిష్ట బ్యాలెన్స్ ఉండదు. ఇది ఖాతా రకం మరియు దాని నిబంధనలపై ఆధారపడి ఉంటుంది. వాయిస్ అసిస్టెంట్ చెప్పే ఒక నిర్దిష్ట మొత్తంపై ఆధారపడవద్దు.`,
  MINIMUM_BALANCE: `కనీస బ్యాలెన్స్ నియమాలు ఖాతా రకాన్ని బట్టి మారుతాయి. మీ నిర్దిష్ట సేవింగ్స్ ఉత్పత్తికి సంబంధించిన అధికారిక నిబంధనలను తనిఖీ చేయండి.`,
  UPI_FAILED: `UPI చెల్లింపు విఫలమైతే, ముందుగా లావాదేవీ స్థితిని మరియు మీ ఖాతా నుండి డబ్బు డెబిట్ అయిందో లేదో తనిఖీ చేయండి. Transaction IDని భద్రపరచి, అవసరమైతే అధికారిక UPI లేదా బ్యాంక్ ఛానల్ ద్వారా ఫిర్యాదు చేయండి.`,
  UPI_PENDING: `UPI చెల్లింపు pendingలో ఉంటే వెంటనే మళ్లీ చెల్లించవద్దు. లావాదేవీ స్థితిని తనిఖీ చేసి, స్థితి స్పష్టమైన తర్వాత గ్రహీతను నిర్ధారించండి.`,

  CREDIT_CARD_DOCUMENTS: `క్రెడిట్ కార్డ్ కోసం గుర్తింపు పత్రం (PAN Card, Aadhaar Card), ప్రస్తుత చిరునామా రుజువు మరియు ఆదాయ రుజువు (గత 3 నెలల salary slips, bank statements లేదా తాజా ITR వంటివి) అవసరం కావచ్చు.`,
  LOAN_DOCUMENTS: `లోన్ దరఖాస్తు కోసం సాధారణంగా గుర్తింపు పత్రం (Aadhaar, PAN), చిరునామా రుజువు, గత 6 నెలల bank statements మరియు ఆదాయ రుజువు (salary slips, Form 16 లేదా ITR వంటివి) అవసరం. ఖచ్చితమైన పత్రాల జాబితా లోన్ రకాన్ని బట్టి మారుతుంది.`,

  UPI_NOT_RECEIVED: `మీ ఖాతా నుండి డబ్బు డెబిట్ అయినా గ్రహీతకు డబ్బు అందకపోతే, Transaction IDని భద్రపరచి అధికారిక UPI యాప్‌లో dispute లేదా complaint ఎంపికను ఉపయోగించండి.`,
  ATM_CASH_NOT_RECEIVED: `ATM నగదు ఇవ్వకపోయినా మీ ఖాతా నుండి డబ్బు డెబిట్ అయితే, Transaction ID లేదా రసీదును భద్రపరచి బ్యాంక్‌లో ATM dispute నమోదు చేయండి.`,
  CARD_BLOCK: `మీ డెబిట్ కార్డ్ పోయినా లేదా దొంగిలించబడినా, అధికారిక బ్యాంక్ ఛానల్ ద్వారా వెంటనే కార్డును block లేదా hotlist చేసి, replacement కార్డ్ కోసం అభ్యర్థించండి.`,
  PIN: `మీ PIN మర్చిపోయినట్లయితే, అధికారిక ATM, mobile లేదా internet banking ద్వారా PIN reset ప్రక్రియను ఉపయోగించండి. మీ PINను ఎవరికీ చెప్పవద్దు.`,
  KYC: `KYC పూర్తి చేయడానికి లేదా అప్‌డేట్ చేయడానికి చెల్లుబాటు అయ్యే గుర్తింపు మరియు చిరునామా పత్రాలతో సమీపంలోని SBI బ్రాంచ్‌కు వెళ్లండి. భద్రత కోసం మీ OTP లేదా PINను ఎవరికీ చెప్పవద్దు.`,

  NOMINEE: `Nomineeని జోడించడానికి లేదా మార్చడానికి బ్యాంక్ అధికారిక ప్రక్రియ లేదా బ్రాంచ్‌ను ఉపయోగించండి.`,
  CHEQUE: `అధికారిక బ్యాంకింగ్ ఛానల్ ద్వారా cheque book కోసం అభ్యర్థించవచ్చు. Chequeపై OTP, PIN లేదా login details ఎప్పుడూ రాయవద్దు.`,
  CASH_DEPOSIT: `నగదు డిపాజిట్ కోసం అందుబాటులో ఉన్న బ్రాంచ్ కౌంటర్ లేదా cash-deposit machineను ఉపయోగించి రసీదును భద్రపరచండి.`,
  CASH_WITHDRAWAL: `మీరు ATM లేదా బ్రాంచ్ ద్వారా నగదు తీసుకోవచ్చు. మీ PINను ఎవరికీ చెప్పవద్దు మరియు లావాదేవీ రసీదును భద్రపరచండి.`,
  CARD_LIMIT: `డెబిట్ కార్డ్ మరియు ATM పరిమితులు కార్డ్ లేదా ఖాతా రకాన్ని బట్టి మారుతాయి. మీ అధికారిక కార్డ్ పరిమితిని తనిఖీ చేయండి; ప్రోటోటైప్ ఒకే సాధారణ పరిమితిని ఊహించదు.`,
  TRANSFER_LIMIT: `UPI మరియు fund-transfer పరిమితులు బ్యాంక్, ఖాతా మరియు చెల్లింపు పద్ధతిని బట్టి మారవచ్చు. బదిలీ చేయడానికి ముందు మీ అధికారిక యాప్‌లో ప్రస్తుత పరిమితిని తనిఖీ చేయండి.`,
  CHARGES: `బ్యాంక్ ఛార్జీలు సేవ మరియు ఖాతా రకాన్ని బట్టి మారుతాయి. ఏదైనా ఫీజు మొత్తాన్ని నమ్మే ముందు ప్రస్తుత అధికారిక ఛార్జీల జాబితాను తనిఖీ చేయండి.`,
  INTEREST: `Savings మరియు FD వడ్డీ రేట్లు ఉత్పత్తిని బట్టి మారుతాయి మరియు మారవచ్చు. నిర్ణయం తీసుకునే ముందు ప్రస్తుత అధికారిక వడ్డీ రేటును తనిఖీ చేయండి.`,
  FD: `Fixed Depositలో డబ్బును ఎంచుకున్న కాలానికి ఉంచి వడ్డీ పొందుతారు. వడ్డీ రేట్లు మరియు ముందస్తు ఉపసంహరణ నియమాలు ఉత్పత్తిని బట్టి మారుతాయి.`,
  LOAN: `YONO యాప్ లేదా internet banking ద్వారా Home Loan, Personal Loan, Car Loan లేదా Education Loan కోసం ఆన్‌లైన్‌లో దరఖాస్తు చేసుకోవచ్చు. అర్హత మరియు అవసరమైన పత్రాల వివరాల కోసం సమీపంలోని బ్రాంచ్‌ను సంప్రదించండి.`,

  LOAN_EMI: `మీ EMI మరియు due date మీ loan accountపై ఆధారపడి ఉంటాయి. ఈ డెమో ఖచ్చితమైన EMIని ఊహించదు; అధికారిక loan statement లేదా appలో తనిఖీ చేయండి.`,
  MOBILE_BANKING: `Mobile లేదా net banking కోసం అధికారిక బ్యాంక్ app లేదా websiteను మాత్రమే ఉపయోగించండి. తెలియని linksలో login details నమోదు చేయవద్దు.`,
  PASSWORD: `Password మర్చిపోయినట్లయితే అధికారిక password-reset ప్రక్రియను ఉపయోగించండి. మీ password, OTP, PIN లేదా CVVను ఎవరికీ చెప్పవద్దు.`,
  FRAUD: `అనధికార లావాదేవీ జరిగితే ప్రభావిత కార్డ్ లేదా ఖాతాను వెంటనే సురక్షితం చేసి, అధికారిక బ్యాంక్ ఛానల్ ద్వారా నివేదించి, లావాదేవీ వివరాలను భద్రపరచండి. OTP లేదా PINను ఎవరికీ చెప్పవద్దు.`,
  COMPLAINT: `ఫిర్యాదు నమోదు చేయడానికి అధికారిక బ్యాంక్ grievance/customer-care channel లేదా బ్రాంచ్‌ను ఉపయోగించండి. Complaint/reference numberను భద్రపరచండి.`,
  ACCOUNT_STATUS: `డెమో ఖాతా స్థితి Active. మీ నిజమైన ఖాతా స్థితిని అధికారిక బ్యాంకింగ్ ఛానల్ ద్వారా తనిఖీ చేయండి.`,
  BANK_DETAILS: `ఈ ప్రోటోటైప్ accounts, payments, cards, KYC, branches మరియు customer safetyకు సంబంధించిన SBI voice-banking ఉపయోగాలను చూపిస్తుంది.`,
  HELP: `మీరు balance, account number, mini statement, branches/ATMs, IFSC, bank timings, minimum/maximum balance, UPI failed/pending, lost card, PIN, KYC, nominee, cheque, cash deposit/withdrawal, limits, charges, interest, FD, loans, EMI, mobile banking, password, fraud మరియు complaints గురించి అడగலாம்.`,
  UNKNOWN_INTENT: `మీ ప్రశ్నను పూర్తిగా అర్థం చేసుకోలేకపోయాను. “నా balance ఎంత?”, “నా UPI payment pendingలో ఉంది”, “నా card పోయింది” లేదా “సమీపంలోని ATM ఎక్కడ ఉంది?” వంటి సరళమైన మాటల్లో అడగండి.`
},
  ur: {
  CHECK_BALANCE: `آپ کے ڈیمو سیونگ اکاؤنٹ میں دستیاب بیلنس ₹12,500 ہے۔ یہ پروٹوٹائپ کے لیے فرضی ڈیٹا ہے۔`,
  CREDIT_CARD_APPLICATION: `کریڈٹ کارڈ کے لیے آپ YONO ایپ یا انٹرنیٹ بینکنگ کے ذریعے آن لائن درخواست دے سکتے ہیں۔ متبادل طور پر، اپنی آمدنی اور شناختی دستاویزات کے ساتھ قریبی برانچ میں جا سکتے ہیں۔`,
  DEBIT_CARD_APPLICATION: `نئے ڈیبٹ کارڈ کے لیے YONO ایپ یا انٹرنیٹ بینکنگ میں لاگ اِن کریں اور 'Card Services' میں درخواست جمع کریں۔ آپ اپنی ہوم برانچ جا کر بھی درخواست دے سکتے ہیں۔`,

  ACCOUNT_NUMBER: `آپ کے ڈیمو اکاؤنٹ کے آخری چار ہندسے 1234 ہیں۔ سیکیورٹی کی وجہ سے مکمل اکاؤنٹ نمبر نہیں بتایا جائے گا۔`,
  MINI_STATEMENT: `حالیہ لین دین: 14 اگست کو ₹5,000 نقد جمع، 12 اگست کو ₹500 UPI ادائیگی، اور 10 اگست کو ₹2,000 ATM سے نقد رقم نکالی گئی۔`,
  BANK_TIMINGS: `اس ڈیمو کے لیے برانچ کے اوقات صبح 10 بجے سے شام 4 بجے تک ہیں۔ تعطیلات میں اوقات مختلف ہو سکتے ہیں۔`,
  NEARBY_BRANCH: `اس پروٹوٹائپ ڈیمو میں آپ کی قریبی برانچ Civil Lines, Prayagraj دکھائی گئی ہے۔ حقیقی فاصلے اور لائیو ٹریکنگ کے لیے map API اور location permission درکار ہوگی۔`,

  DEBIT_CARD_DOCUMENTS: `عام طور پر، اگر آپ کا بینک اکاؤنٹ مکمل طور پر KYC اپ ڈیٹ ہے تو ڈیبٹ کارڈ کے لیے الگ دستاویزات کی ضرورت نہیں ہوتی۔ نئے اکاؤنٹ کے لیے عام شناختی ثبوت (Aadhaar، PAN) اور پتہ کا ثبوت کافی ہوتا ہے۔`,
  KYC_DOCUMENTS: `KYC کی تصدیق مکمل کرنے کے لیے ایک درست شناختی ثبوت (جیسے Aadhaar Card، PAN Card، Voter ID یا Passport) اور موجودہ پتے کا ثبوت درکار ہے۔ براہِ کرم اصل دستاویزات اور ان کی نقول کے ساتھ قریبی برانچ جائیں۔`,

  ATM: `ڈیمو میں Civil Lines, Prayagraj میں SBI ATM دکھایا گیا ہے۔ حقیقی ATM تلاش کرنے کے لیے location permission درکار ہوگی۔`,
  IFSC: `پروٹوٹائپ میں ڈیمو IFSC SBIN0000000 استعمال کیا گیا ہے۔ حقیقی رقم کی منتقلی کے لیے ہمیشہ اپنی برانچ کا سرکاری IFSC استعمال کریں۔`,
  ACCOUNT_TYPE: `اس پروٹوٹائپ میں ڈیمو Savings Account استعمال کیا گیا ہے۔`,
  ACCOUNT_OPENING: `نیا اکاؤنٹ کھولنے کے لیے درست شناختی ثبوت (جیسے Aadhaar Card، PAN یا Passport) اور موجودہ پتے کا ثبوت درکار ہے۔ براہِ کرم اصل دستاویزات اور ان کی نقول کے ساتھ قریبی برانچ جائیں۔`,
  HOLIDAY_BANK: `SBI بینک کی برانچیں تمام اتوار اور ہر ماہ کے دوسرے اور چوتھے ہفتہ کو بند رہتی ہیں۔ سرکاری، قومی اور علاقائی تعطیلات کی مکمل فہرست کے لیے SBI کی سرکاری 'Holiday Calendar' دیکھیں، کیونکہ تہواروں کی تاریخیں ریاست کے لحاظ سے مختلف ہو سکتی ہیں۔`,

  MAX_BALANCE: `ہر SBI اکاؤنٹ کے لیے کوئی ایک مقررہ زیادہ سے زیادہ بیلنس نہیں ہے۔ یہ اکاؤنٹ کی قسم اور اس کی شرائط پر منحصر ہے۔ وائس اسسٹنٹ کی بتائی ہوئی کسی مقررہ رقم پر انحصار نہ کریں۔`,
  MINIMUM_BALANCE: `کم از کم بیلنس کے قواعد اکاؤنٹ کی قسم پر منحصر ہوتے ہیں۔ اپنے مخصوص savings product کی سرکاری شرائط چیک کریں۔`,
  UPI_FAILED: `اگر UPI ادائیگی ناکام ہو گئی ہے تو پہلے لین دین کی حیثیت اور یہ چیک کریں کہ آیا آپ کے اکاؤنٹ سے رقم کٹی ہے۔ Transaction ID محفوظ رکھیں اور ضرورت پڑنے پر سرکاری UPI یا بینک چینل کے ذریعے شکایت درج کریں۔`,
  UPI_PENDING: `اگر UPI ادائیگی pending ہے تو فوراً دوبارہ ادائیگی نہ کریں۔ لین دین کی حیثیت چیک کریں اور حیثیت واضح ہونے کے بعد وصول کنندہ کی تصدیق کریں۔`,

  CREDIT_CARD_DOCUMENTS: `کریڈٹ کارڈ کے لیے شناختی ثبوت (PAN Card، Aadhaar Card)، موجودہ پتے کا ثبوت اور آمدنی کا ثبوت (جیسے گزشتہ 3 ماہ کی salary slips، bank statements یا تازہ ترین ITR) درکار ہو سکتا ہے۔`,
  LOAN_DOCUMENTS: `قرض کی درخواست کے لیے عام طور پر شناختی ثبوت (Aadhaar، PAN)، پتے کا ثبوت، گزشتہ 6 ماہ کے bank statements اور آمدنی کا ثبوت (salary slips، Form 16 یا ITR) درکار ہوتا ہے۔ درست دستاویزات کی فہرست قرض کی قسم پر منحصر ہے۔`,

  UPI_NOT_RECEIVED: `اگر آپ کے اکاؤنٹ سے رقم کٹ گئی ہے لیکن وصول کنندہ کو رقم نہیں ملی، تو Transaction ID محفوظ رکھیں اور سرکاری UPI ایپ میں dispute یا complaint کا اختیار استعمال کریں۔`,
  ATM_CASH_NOT_RECEIVED: `اگر ATM نے نقد رقم نہیں دی لیکن آپ کے اکاؤنٹ سے رقم کٹ گئی ہے، تو Transaction ID یا رسید محفوظ رکھیں اور بینک میں ATM dispute درج کریں۔`,
  CARD_BLOCK: `اگر آپ کا ڈیبٹ کارڈ گم یا چوری ہو گیا ہے تو سرکاری بینک چینل کے ذریعے فوراً کارڈ کو block یا hotlist کریں اور متبادل کارڈ کے لیے درخواست دیں۔`,
  PIN: `اگر آپ اپنا PIN بھول گئے ہیں تو سرکاری ATM، موبائل یا انٹرنیٹ بینکنگ کے ذریعے PIN reset کا عمل استعمال کریں۔ اپنا PIN کسی کے ساتھ شیئر نہ کریں۔`,
  KYC: `KYC مکمل یا اپ ڈیٹ کرنے کے لیے اپنے درست شناختی اور پتے کے ثبوت کے ساتھ قریبی SBI برانچ جائیں۔ سیکیورٹی کے لیے اپنا OTP یا PIN کسی کے ساتھ شیئر نہ کریں۔`,

  NOMINEE: `Nominee شامل کرنے یا تبدیل کرنے کے لیے بینک کے سرکاری طریقہ کار یا برانچ کا استعمال کریں۔`,
  CHEQUE: `آپ سرکاری بینکنگ چینل کے ذریعے cheque book کے لیے درخواست دے سکتے ہیں۔ Cheque پر کبھی بھی OTP، PIN یا login details نہ لکھیں۔`,
  CASH_DEPOSIT: `نقد رقم جمع کرنے کے لیے دستیاب برانچ کاؤنٹر یا cash-deposit machine استعمال کریں اور رسید محفوظ رکھیں۔`,
  CASH_WITHDRAWAL: `آپ ATM یا برانچ سے نقد رقم نکال سکتے ہیں۔ اپنا PIN کسی کے ساتھ شیئر نہ کریں اور لین دین کی رسید محفوظ رکھیں۔`,
  CARD_LIMIT: `ڈیبٹ کارڈ اور ATM کی حدود کارڈ یا اکاؤنٹ کی قسم پر منحصر ہوتی ہیں۔ اپنی سرکاری card limit چیک کریں؛ پروٹوٹائپ کسی ایک عمومی حد کو فرض نہیں کرتا۔`,
  TRANSFER_LIMIT: `UPI اور fund-transfer limits بینک، اکاؤنٹ اور ادائیگی کے طریقے کے مطابق مختلف ہو سکتی ہیں۔ رقم منتقل کرنے سے پہلے اپنی سرکاری ایپ میں موجودہ limit چیک کریں۔`,
  CHARGES: `بینک کے charges سروس اور اکاؤنٹ کی قسم پر منحصر ہوتے ہیں۔ کسی فیس کی رقم پر انحصار کرنے سے پہلے موجودہ سرکاری charges list چیک کریں۔`,
  INTEREST: `Savings اور FD کی interest rates product پر منحصر ہوتی ہیں اور تبدیل ہو سکتی ہیں۔ فیصلہ کرنے سے پہلے موجودہ سرکاری interest rate چیک کریں۔`,
  FD: `Fixed Deposit میں رقم منتخب مدت کے لیے رکھی جاتی ہے اور اس پر سود ملتا ہے۔ شرحیں اور قبل از وقت رقم نکالنے کے قواعد product کے مطابق مختلف ہوتے ہیں۔`,
  LOAN: `آپ YONO ایپ یا internet banking کے ذریعے Home Loan، Personal Loan، Car Loan یا Education Loan کے لیے آن لائن درخواست دے سکتے ہیں۔ اہلیت اور دستاویزات کی تفصیلات کے لیے قریبی برانچ جائیں۔`,

  LOAN_EMI: `آپ کی EMI اور due date آپ کے loan account پر منحصر ہے۔ یہ ڈیمو کسی مخصوص EMI کو فرض نہیں کرتا؛ سرکاری loan statement یا app میں چیک کریں۔`,
  MOBILE_BANKING: `Mobile یا net banking کے لیے صرف سرکاری بینک app یا website استعمال کریں۔ نامعلوم links پر login details درج نہ کریں۔`,
  PASSWORD: `اگر آپ اپنا password بھول گئے ہیں تو سرکاری password-reset عمل استعمال کریں۔ اپنا password، OTP، PIN یا CVV کسی کے ساتھ شیئر نہ کریں۔`,
  FRAUD: `غیر مجاز لین دین کی صورت میں متاثرہ card یا account کو فوراً محفوظ کریں، سرکاری بینک چینل کے ذریعے رپورٹ کریں اور لین دین کی تفصیلات محفوظ رکھیں۔ OTP یا PIN کسی کے ساتھ شیئر نہ کریں۔`,
  COMPLAINT: `شکایت درج کرنے کے لیے سرکاری بینک grievance/customer-care channel یا برانچ کا استعمال کریں۔ Complaint/reference number محفوظ رکھیں۔`,
  ACCOUNT_STATUS: `ڈیمو اکاؤنٹ کی حیثیت Active ہے۔ اپنے حقیقی اکاؤنٹ کی حیثیت سرکاری بینکنگ چینل کے ذریعے چیک کریں۔`,
  BANK_DETAILS: `یہ پروٹوٹائپ SBI voice-banking کے استعمالات دکھاتا ہے، جن میں accounts، payments، cards، KYC، branches اور customer safety شامل ہیں۔`,
  HELP: `آپ balance، account number، mini statement، branches/ATMs، IFSC، bank timings، minimum/maximum balance، UPI failed/pending، lost card، PIN، KYC، nominee، cheque، cash deposit/withdrawal، limits، charges، interest، FD، loans، EMI، mobile banking، password، fraud اور complaints کے بارے میں پوچھ سکتے ہیں۔`,
  UNKNOWN_INTENT: `میں آپ کی بات پوری طرح سمجھ نہیں سکا۔ آسان الفاظ میں پوچھیں، جیسے “میرا balance کتنا ہے؟”، “میری UPI payment pending ہے”، “میرا card گم ہو گیا ہے”، یا “قریبی ATM کہاں ہے؟”`
  }
};
function normalize(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[!?.,;:।,¿¡]/g, " ")
    .replace(/[-_/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(t, words) {
  return words.some(w => t.includes(normalize(w)));
}

function tokenScore(t, key) {
  const k = normalize(key);
  if (!k) return 0;
  const words = k.split(" ").filter(Boolean);
  if (t.includes(k)) return words.length >= 2 ? 30 + Math.min(10, k.length / 5) : 8;
  const tt = new Set(t.split(" "));
  const overlap = words.filter(x => tt.has(x)).length;
  if (!overlap) return 0;
  const ratio = overlap / words.length;
  return ratio >= 0.67 ? 4 + overlap * 2 : 0;
}
function detectIntent(text) {
  const t = normalize(text);

  // Specific intents always win over broad intents.
      if (hasAny(t, ["apply", "request", "आवेदन", "अनुरोध", "chahiye", "चाहिए", "kise milega", "कैसे लें"]) && hasAny(t, ["debit card", "atm card", "डेबिट कार्ड", "एटीएम कार्ड"])) return "DEBIT_CARD_APPLICATION";
  if (hasAny(t, ["document", "documents", "कागज", "कागजात", "दस्तावेज", "proof", "papers", "paper"]) && hasAny(t, ["credit card", "क्रेडिट कार्ड", "credit"])) return "CREDIT_CARD_DOCUMENTS";
  if (hasAny(t, ["document", "documents", "कागज", "कागजात", "दस्तावेज", "proof", "papers", "paper"]) && hasAny(t, ["debit card", "atm card", "डेबिट कार्ड", "एटीएम कार्ड"])) return "DEBIT_CARD_DOCUMENTS";
  if (hasAny(t, ["document", "documents", "कागज", "कागजात", "दस्तावेज", "proof", "papers", "paper"]) && hasAny(t, ["kyc", "केवाईसी"])) return "KYC_DOCUMENTS";
  if (hasAny(t, ["document", "documents", "कागज", "कागजात", "दस्तावेज", "proof", "papers", "paper"]) && hasAny(t, ["loan", "लोन", "ऋण"])) return "LOAN_DOCUMENTS";

  if (hasAny(t, ["maximum balance","max balance","maximum amount","how much can i keep","account me maximum","अधिकतम बैलेंस","अधिकतम राशि","कितना पैसा रख सकता","kitna balance rakh sakta"])) return "MAX_BALANCE";
  if (hasAny(t, ["मेरे खाते में कितने पैसे","मेरे खाते में कितना पैसा","मेरे account में कितना","mere account mein kitna"])) return "CHECK_BALANCE";
  if (hasAny(t, ["minimum balance","min balance","minimum amount","minimum balance required","न्यूनतम बैलेंस","कम से कम कितना","minimum kitna"])) return "MINIMUM_BALANCE";
  if (hasAny(t, ["account me max","max kitna","maximum kitna","maximum balance","अधिकतम"])) return "MAX_BALANCE";
  if (hasAny(t, ["close savings account","close account","account closure","खाता बंद करना","अकाउंट बंद करना"])) return "ACCOUNT_CLOSURE";
  if (hasAny(t, ["account type","which account","savings account","current account","मेरा खाता कौन सा","खाता कौन सा","account ka type"])) return "ACCOUNT_TYPE";
  if (hasAny(t, ["upi pin","यूपीआई पिन","upi pin भूल","upi pin बदल"])) return "UPI_PIN";
  if (hasAny(t, ["upi pending","यूपीआई पेंडिंग","payment pending","transaction pending"])) return "UPI_PENDING";
  if (hasAny(t, ["upi limit","यूपीआई लिमिट","fund transfer limit","transfer limit"])) return "TRANSFER_LIMIT";
  if (hasAny(t, ["cash withdrawal limit","atm limit","daily atm limit","card limit","एटीएम लिमिट","कार्ड लिमिट"])) return "CARD_LIMIT";
  if (hasAny(t, ["cash deposit machine","cdm","cash deposit atm","सीडीएम"])) return "CASH_DEPOSIT_MACHINE";
  if (hasAny(t, ["cheque deposit","check deposit","चेक जमा","cheque book","check book","chequebook"])) return "CHEQUE";
  if (hasAny(t, ["cash deposit","deposit cash","cash जमा","नकद जमा","branch me cash"])) return "CASH_DEPOSIT";
  if (hasAny(t, ["bank holiday","holiday list","बैंक की छुट्टी","बैंक छुट्टी","bank holidays"])) return "HOLIDAY_BANK";
  if (hasAny(t, ["update registered mobile"])) return "MOBILE_UPDATE";
  if (hasAny(t, ["account active","account status","खाता active","खाता सक्रिय","account dormant"])) return "ACCOUNT_STATUS";
  if (hasAny(t, ["card expiry","expired card","card expire","कार्ड एक्सपायर"])) return "CARD_EXPIRY";
  if (hasAny(t, ["activate card","card activation","activate debit card","कार्ड एक्टिवेट"])) return "CARD_ACTIVATION";
  if (hasAny(t, ["unblock card","card unblock","डेबिट कार्ड अनब्लॉक","कार्ड अनब्लॉक"])) return "CARD_UNBLOCK";
  if (hasAny(t, ["contactless card","tap to pay","contactless payment","कॉन्टैक्टलेस"])) return "CONTACTLESS";
  if (hasAny(t, ["international card","international transaction","international payment","foreign transaction","विदेश में कार्ड"])) return "INTERNATIONAL_CARD";
  if (hasAny(t, ["close account","account closure","खाता बंद करना","अकाउंट बंद करना"])) return "ACCOUNT_CLOSURE";
  if (hasAny(t, ["branch transfer","change branch","home branch change","branch change","होम ब्रांच"])) return "BRANCH_TRANSFER";
  if (hasAny(t, ["dormant account","inactive account","inoperative account","डॉर्मेंट अकाउंट","निष्क्रिय खाता"])) return "DORMANT";
  if (hasAny(t, ["phishing","fake link","fake sms","fake call","phishing scam","फर्जी लिंक","फर्जी sms","फर्जी कॉल"])) return "PHISHING";
  if (hasAny(t, ["atm card retained","atm swallowed","card stuck in atm","एटीएम ने कार्ड रख लिया","एटीएम में कार्ड फंस गया","atm ने card रख लिया"])) return "ATM_RETENTION";
  if (hasAny(t, ["atm receipt","cash withdrawal receipt","एटीएम रसीद"])) return "ATM_RECEIPT";

  if (hasAny(t, ["upi"]) && hasAny(t, ["receiver","recipient","not received","paisa nahi mila","पैसा नहीं मिला","सामने वाले","गलत id","गलत आईडी","wrong id","wrong upi","galat","गलत"])) return "UPI_NOT_RECEIVED";
  if (hasAny(t, ["upi"]) && hasAny(t, ["fail","failed","failure","नहीं हुआ","फेल","काम नहीं"])) return "UPI_FAILED";
  if (hasAny(t, ["upi"]) && hasAny(t, ["pending","atka","लंबित","पेंडिंग"])) return "UPI_PENDING";
  if (hasAny(t, ["upi"]) && hasAny(t, ["wrong upi","wrong id","गलत upi","गलत यूपीआई","गलत id","गलत आईडी"])) return "UPI_NOT_RECEIVED";
  if (hasAny(t, ["upi"]) && hasAny(t, ["money not received","payment not received","paisa nahi mila","पैसा नहीं मिला","सामने वाले को नहीं मिला","receiver did not get"])) return "UPI_NOT_RECEIVED";

  if (hasAny(t, ["cash withdraw","cash withdrawal","cash withdrawal नहीं","cash withdraw nahi","cash नहीं निकला"])) {
    if (hasAny(t, ["cut","कट","debit","debited","deducted","account"])) return "ATM_CASH_NOT_RECEIVED";
  }
  if (hasAny(t, ["atm","एटीएम"]) && hasAny(t, ["cash","पैसा","withdraw","निकला","नहीं दिया","नहीं मिला"]) &&
      hasAny(t, ["debit","debited","कट","कट गया","deducted","नहीं निकला","नहीं दिया","cash not"])) return "ATM_CASH_NOT_RECEIVED";

  if (hasAny(t, ["card","कार्ड"]) && hasAny(t, ["lost","खो गया","खोया","चोरी","गुम"])) return "CARD_BLOCK";
  if (hasAny(t, ["loan","लोन"]) && hasAny(t, ["emi","ईएमआई","installment","किश्त"])) return "LOAN_EMI";
  if (hasAny(t, ["otp","ओटीपी"]) && hasAny(t, ["share","देना","बताएं","बताओ","share karna","किसी को"])) return "PHISHING";
  if (hasAny(t, ["account security","secure account","account ko secure","खाता सुरक्षित","अकाउंट सुरक्षित"])) return "BANK_TRANSFER_SAFETY";
  if (hasAny(t, ["account fraud","fraud","unauthorized transaction","unknown transaction","अनजान ट्रांजैक्शन","अनधिकृत लेनदेन","फ्रॉड"])) return "FRAUD";
  if (hasAny(t, ["bank holiday","holiday list","बैंक की छुट्टी","बैंक छुट्टी","bank holiday"]) ) return "HOLIDAY_BANK";
  if (hasAny(t, ["fourth saturday","second saturday","third saturday","first saturday","fifth saturday","saturday","शनिवार"]) && (hasAny(t, ["bank","branch","बैंक","शाखा"]) || hasAny(t, ["holiday","closed","open","working"]))) return "SATURDAY_BANK";
  if (hasAny(t, ["sunday","रविवार"]) && hasAny(t, ["bank","branch","बैंक","शाखा"])) return "SUNDAY_BANK";
  if (hasAny(t, ["lunch","लंच"])) return "BRANCH_LUNCH";
  if (hasAny(t, ["cheque","चेक"]) && hasAny(t, ["deposit","जमा"])) return "CHEQUE";
  if (hasAny(t, ["today","aaj","आज"]) && hasAny(t, ["bank","बैंक","branch","शाखा"])) return "TODAY_BANK";

  let best = { intent: "UNKNOWN_INTENT", score: 0 };
  for (const p of intentPatterns) {
    let score = 0;
    for (const k of p.keys) score += tokenScore(t, k);

    // Intent-specific contextual boosts reduce collisions between broad terms.
    if (p.intent === "UPI_FAILED" && hasAny(t, ["upi"])) score += 8;
    if (p.intent === "UPI_PENDING" && hasAny(t, ["upi"])) score += 8;
    if (p.intent === "LOAN_EMI" && hasAny(t, ["emi","ईएमआई"])) score += 10;
    if (p.intent === "ATM_CASH_NOT_RECEIVED" && hasAny(t, ["atm","एटीएम"])) score += 8;
    if (p.intent === "MAX_BALANCE" && hasAny(t, ["maximum","maximum balance","max","अधिकतम"])) score += 10;
    if (p.intent === "MINIMUM_BALANCE" && hasAny(t, ["minimum","न्यूनतम"])) score += 10;

    if (score > best.score) best = { intent: p.intent, score };
  }
  return best.intent;
}

// Compact built-in responses for common demo intents. For the remaining intents,
// Bhashini translation can be enabled with environment variables; otherwise the
// assistant safely falls back to the English response instead of inventing facts.
const multilingualCore = {
  mr: {
    CHECK_BALANCE:"तुमच्या डेमो सेव्हिंग्स खात्यातील उपलब्ध शिल्लक ₹25,400 आहे. हा फक्त प्रोटोटाइपमधील mock data आहे.",
    MAX_BALANCE:"प्रत्येक SBI खात्यासाठी एकच सार्वत्रिक कमाल शिल्लक नसते. ती खात्याच्या प्रकारावर आणि लागू नियमांवर अवलंबून असते.",
    UPI_FAILED:"UPI पेमेंट अयशस्वी झाले असल्यास transaction status आणि रक्कम खात्यातून वजा झाली आहे का ते तपासा.",
    UPI_PENDING:"UPI पेमेंट pending असल्यास लगेच पुन्हा पेमेंट करू नका. आधी transaction status तपासा.",
    CARD_BLOCK:"डेबिट कार्ड हरवले किंवा चोरीला गेले असल्यास अधिकृत बँक माध्यमातून ते त्वरित block किंवा hotlist करा.",
    KYC:"KYC update करण्यासाठी अधिकृत बँक माध्यम किंवा शाखेचा वापर करा. OTP किंवा PIN कोणालाही सांगू नका.",
    MINI_STATEMENT:"तुमच्या डेमो खात्यातील अलीकडील व्यवहार: ₹5,000 cash deposit, ₹500 UPI payment आणि ₹2,000 ATM withdrawal."
  },
  bn: {
    CHECK_BALANCE:"আপনার ডেমো সেভিংস অ্যাকাউন্টে উপলব্ধ ব্যালেন্স ₹25,400। এটি শুধু প্রোটোটাইপের mock data।",
    MAX_BALANCE:"প্রতিটি SBI অ্যাকাউন্টের জন্য একটি নির্দিষ্ট সর্বোচ্চ ব্যালেন্স নেই। এটি অ্যাকাউন্টের ধরন ও নিয়মের উপর নির্ভর করে।",
    UPI_FAILED:"UPI পেমেন্ট ব্যর্থ হলে transaction status এবং অ্যাকাউন্ট থেকে টাকা কাটা হয়েছে কি না দেখুন।",
    UPI_PENDING:"UPI পেমেন্ট pending থাকলে সঙ্গে সঙ্গে আবার পেমেন্ট করবেন না। আগে transaction status দেখুন।",
    CARD_BLOCK:"ডেবিট কার্ড হারিয়ে গেলে বা চুরি হলে অফিসিয়াল ব্যাংক চ্যানেলের মাধ্যমে দ্রুত block বা hotlist করুন।",
    KYC:"KYC update করতে অফিসিয়াল ব্যাংক চ্যানেল বা শাখা ব্যবহার করুন। OTP বা PIN কাউকে বলবেন না।",
    MINI_STATEMENT:"ডেমো অ্যাকাউন্টের সাম্প্রতিক লেনদেন: ₹5,000 cash deposit, ₹500 UPI payment এবং ₹2,000 ATM withdrawal।"
  },
  gu: {
    CHECK_BALANCE:"તમારા ડેમો સેવિંગ્સ ખાતામાં ઉપલબ્ધ બેલેન્સ ₹25,400 છે. આ માત્ર પ્રોટોટાઇપનું mock data છે.",
    MAX_BALANCE:"દરેક SBI ખાતા માટે એક જ universal maximum balance નથી. તે ખાતાના પ્રકાર અને નિયમો પર આધારિત છે.",
    UPI_FAILED:"UPI payment fail થાય તો transaction status અને ખાતામાંથી રકમ કપાઈ છે કે નહીં તે તપાસો.",
    UPI_PENDING:"UPI payment pending હોય તો તરત ફરીથી payment ન કરો. પહેલાં transaction status તપાસો.",
    CARD_BLOCK:"ડેબિટ કાર્ડ ખોવાઈ જાય અથવા ચોરી થાય તો official bank channelથી તરત block અથવા hotlist કરો.",
    KYC:"KYC update માટે official bank channel અથવા branchનો ઉપયોગ કરો. OTP અથવા PIN કોઈને ન આપો.",
    MINI_STATEMENT:"ડેમો ખાતાની તાજેતરની transactions: ₹5,000 cash deposit, ₹500 UPI payment અને ₹2,000 ATM withdrawal."
  },
  pa: {
    CHECK_BALANCE:"ਤੁਹਾਡੇ ਡੈਮੋ ਸੇਵਿੰਗਜ਼ ਖਾਤੇ ਵਿੱਚ ਉਪਲਬਧ ਬੈਲੈਂਸ ₹25,400 ਹੈ। ਇਹ ਸਿਰਫ਼ ਪ੍ਰੋਟੋਟਾਈਪ ਦਾ mock data ਹੈ।",
    MAX_BALANCE:"ਹਰ SBI ਖਾਤੇ ਲਈ ਇੱਕੋ universal maximum balance ਨਹੀਂ ਹੁੰਦਾ। ਇਹ ਖਾਤੇ ਦੀ ਕਿਸਮ ਅਤੇ ਨਿਯਮਾਂ 'ਤੇ ਨਿਰਭਰ ਕਰਦਾ ਹੈ।",
    UPI_FAILED:"ਜੇ UPI payment fail ਹੋ ਗਈ ਹੈ ਤਾਂ transaction status ਅਤੇ account debit ਹੋਇਆ ਹੈ ਜਾਂ ਨਹੀਂ, ਇਹ ਚੈੱਕ ਕਰੋ।",
    UPI_PENDING:"ਜੇ UPI payment pending ਹੈ ਤਾਂ ਤੁਰੰਤ ਦੁਬਾਰਾ payment ਨਾ ਕਰੋ। ਪਹਿਲਾਂ transaction status ਚੈੱਕ ਕਰੋ।",
    CARD_BLOCK:"ਜੇ debit card ਗੁੰਮ ਜਾਂ ਚੋਰੀ ਹੋ ਗਿਆ ਹੈ ਤਾਂ official bank channel ਰਾਹੀਂ ਤੁਰੰਤ block ਜਾਂ hotlist ਕਰੋ।",
    KYC:"KYC update ਕਰਨ ਲਈ official bank channel ਜਾਂ branch ਵਰਤੋ। OTP ਜਾਂ PIN ਕਿਸੇ ਨੂੰ ਨਾ ਦਿਓ।",
    MINI_STATEMENT:"ਡੈਮੋ ਖਾਤੇ ਦੀਆਂ ਹਾਲੀਆ transactions: ₹5,000 cash deposit, ₹500 UPI payment ਅਤੇ ₹2,000 ATM withdrawal।"
  },
  ta: {
    CHECK_BALANCE:"உங்கள் டெமோ சேமிப்பு கணக்கில் உள்ள இருப்பு ₹25,400. இது prototype-இன் mock data.",
    MAX_BALANCE:"ஒவ்வொரு SBI கணக்கிற்கும் ஒரே universal maximum balance இல்லை. அது கணக்கு வகை மற்றும் விதிமுறைகளுக்கு ஏற்ப மாறும்.",
    UPI_FAILED:"UPI payment தோல்வியடைந்தால் transaction status மற்றும் பணம் debit ஆனதா என்பதை சரிபார்க்கவும்.",
    UPI_PENDING:"UPI payment pending என்றால் உடனே மீண்டும் payment செய்ய வேண்டாம். முதலில் transaction status பார்க்கவும்.",
    CARD_BLOCK:"Debit card தொலைந்தால் அல்லது திருடப்பட்டால் official bank channel மூலம் உடனே block அல்லது hotlist செய்யவும்.",
    KYC:"KYC update செய்ய official bank channel அல்லது branch பயன்படுத்தவும். OTP அல்லது PIN யாரிடமும் சொல்ல வேண்டாம்.",
    MINI_STATEMENT:"டெமோ கணக்கின் சமீபத்திய transactions: ₹5,000 cash deposit, ₹500 UPI payment மற்றும் ₹2,000 ATM withdrawal."
  },
  te: {
    CHECK_BALANCE:"మీ డెమో సేవింగ్స్ ఖాతాలో అందుబాటులో ఉన్న బ్యాలెన్స్ ₹25,400. ఇది ప్రోటోటైప్ mock data మాత్రమే.",
    MAX_BALANCE:"ప్రతి SBI ఖాతాకు ఒకే universal maximum balance ఉండదు. ఇది ఖాతా రకం మరియు నిబంధనలపై ఆధారపడి ఉంటుంది.",
    UPI_FAILED:"UPI payment విఫలమైతే transaction status మరియు ఖాతా నుంచి డబ్బు debit అయిందో లేదో చూడండి.",
    UPI_PENDING:"UPI payment pending అయితే వెంటనే మళ్లీ payment చేయకండి. ముందుగా transaction status చూడండి.",
    CARD_BLOCK:"Debit card పోయినా లేదా దొంగిలించబడినా official bank channel ద్వారా వెంటనే block లేదా hotlist చేయండి.",
    KYC:"KYC update కోసం official bank channel లేదా branch ఉపయోగించండి. OTP లేదా PIN ఎవరికీ చెప్పకండి.",
    MINI_STATEMENT:"డెమో ఖాతా ఇటీవలి transactions: ₹5,000 cash deposit, ₹500 UPI payment మరియు ₹2,000 ATM withdrawal."
  },
  kn: {
    CHECK_BALANCE:"ನಿಮ್ಮ ಡೆಮೋ ಉಳಿತಾಯ ಖಾತೆಯ ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ₹25,400. ಇದು ಪ್ರೋಟೋಟೈಪ್‌ನ mock data ಮಾತ್ರ.",
    MAX_BALANCE:"ಪ್ರತಿ SBI ಖಾತೆಗೆ ಒಂದೇ universal maximum balance ಇರುವುದಿಲ್ಲ. ಅದು ಖಾತೆಯ ಪ್ರಕಾರ ಮತ್ತು ನಿಯಮಗಳ ಮೇಲೆ ಅವಲಂಬಿತವಾಗಿದೆ.",
    UPI_FAILED:"UPI payment ವಿಫಲವಾದರೆ transaction status ಮತ್ತು ಖಾತೆಯಿಂದ ಹಣ debit ಆಗಿದೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.",
    UPI_PENDING:"UPI payment pending ಇದ್ದರೆ ತಕ್ಷಣ ಮತ್ತೆ payment ಮಾಡಬೇಡಿ. ಮೊದಲು transaction status ಪರಿಶೀಲಿಸಿ.",
    CARD_BLOCK:"Debit card ಕಳೆದುಹೋದರೆ ಅಥವಾ ಕಳುವಾದರೆ official bank channel ಮೂಲಕ ತಕ್ಷಣ block ಅಥವಾ hotlist ಮಾಡಿ.",
    KYC:"KYC update ಮಾಡಲು official bank channel ಅಥವಾ branch ಬಳಸಿ. OTP ಅಥವಾ PIN ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.",
    MINI_STATEMENT:"ಡೆಮೋ ಖಾತೆಯ ಇತ್ತೀಚಿನ transactions: ₹5,000 cash deposit, ₹500 UPI payment ಮತ್ತು ₹2,000 ATM withdrawal."
  }
};

function getIndianWeekInfo(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", { timeZone:"Asia/Kolkata", weekday:"long", day:"numeric", month:"numeric", year:"numeric" }).formatToParts(date);
  const get = (type) => parts.find(p => p.type === type)?.value;
  return { weekday:get("weekday"), day:Number(get("day")), month:Number(get("month")), year:Number(get("year")) };
}

function saturdayNumber(day, month, year) {
  let count = 0;
  for (let d=1; d<=day; d++) {
    const dt = new Date(Date.UTC(year, month-1, d));
    if (dt.getUTCDay() === 6) count++;
  }
  return count;
}

function currentBranchStatus() {
  const now = new Date();
  const info = getIndianWeekInfo(now);
  if (info.weekday === "Sunday") return "आज रविवार है, इसलिए सामान्य SBI branch बंद रहती है।";
  if (info.weekday === "Saturday") {
    const n = saturdayNumber(info.day, info.month, info.year);
    if (n === 2 || n === 4) return `आज महीने का ${n === 2 ? "दूसरा" : "चौथा"} शनिवार है, इसलिए सामान्य SBI branch holiday है।`;
    return `आज महीने का ${n === 1 ? "पहला" : n === 3 ? "तीसरा" : "पांचवां"} शनिवार है। सामान्य नियम में branch working day हो सकती है, लेकिन local holiday/branch schedule verify करें।`;
  }
  return "आज सामान्य weekday है। Demo branch को सुबह 10 बजे से शाम 4 बजे तक working माना गया है; local holiday होने पर schedule बदल सकता है।";
}

function getResponse(intent, lang) {
  if (intent === "CHECK_BALANCE" && lang === "hi") return "आपके डेमो सेविंग्स खाते में उपलब्ध बैलेंस पच्चीस हजार चार सौ रुपये है। यह केवल प्रोटोटाइप का mock data है।";
  if (intent === "MINI_STATEMENT" && lang === "hi") return "हाल के तीन लेन-देन: 14 अगस्त को पांच हजार रुपये cash deposit, 12 अगस्त को पांच सौ रुपये UPI payment, और 10 अगस्त को दो हजार रुपये ATM withdrawal।";
  if (intent === "TODAY_BANK" && lang === "hi") return currentBranchStatus();
  if (multilingualCore[lang]?.[intent]) return multilingualCore[lang][intent];

  const pack = replies[lang] || replies.en;
  return pack[intent] || replies.en[intent] || replies.en.UNKNOWN_INTENT;
}

function json(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function serveFile(res, file) {
  const ext = path.extname(file);
  const types = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8" };
  fs.readFile(file, (err, data) => {
    if (err) return json(res, 404, {error:"File not found"});
    res.writeHead(200, {"Content-Type": types[ext] || "application/octet-stream"});
    res.end(data);
  });
}

function readBody(req, cb) {
  let body = "";
  req.on("data", c => { body += c; if (body.length > 1e6) req.destroy(); });
  req.on("end", () => {
    try { cb(null, JSON.parse(body || "{}")); }
    catch (e) { cb(e); }
  });
}

const server = http.createServer((req, res) => {
  const u = url.parse(req.url, true);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Methods":"GET,POST,OPTIONS", "Access-Control-Allow-Headers":"Content-Type"});
    return res.end();
  }

  if (req.method === "GET" && u.pathname === "/api/health") {
    return json(res, 200, {
      ok:true,
      service:"SBI Voice Banking Assistant",
      mode:SARVAM_API_KEY ? "sarvam-voice" : "offline-demo",
      sarvamConfigured:Boolean(SARVAM_API_KEY)
    });
  }

  if (req.method === "GET" && u.pathname === "/api/mock-data") {
    return json(res, 200, db);
  }

  if (req.method === "POST" && u.pathname === "/api/detect-intent") {
    return readBody(req, (err, body) => {
      if (err || !body.transcript) return json(res, 400, {error:"transcript is required"});
      const intent = detectIntent(body.transcript);
      const language = body.language || "hi";
      return json(res, 200, {
        intent,
        responseText: getResponse(intent, language),
        safety: "Demo only. Never share OTP, PIN, CVV, password or full account number."
      });
    });
  }

  if (req.method === "POST" && u.pathname === "/api/text-to-speech") {
    return readBody(req, async (err, body) => {
      if (err) return json(res, 400, {error:"Invalid JSON body"});
      if (!body.text) return json(res, 400, {error:"text is required"});
      if (!SARVAM_API_KEY) return json(res, 503, {error:"SARVAM_API_KEY is not configured"});
      if (body.text.length > 2500) return json(res, 400, {error:"Text is too long for Sarvam Bulbul v3 REST (max 2500 characters)"});

      try {
        const languageCode = body.language_code || body.language || "hi-IN";
        const payload = {
          text: body.text,
          model: "bulbul:v3",
          language_code: languageCode,
          speaker: body.speaker || "shubh",
          output_audio_codec: "wav",
          speech_sample_rate: 24000,
          pace: 1.0
        };
        const apiRes = await fetch("https://api.sarvam.ai/text-to-speech", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY
          },
          body: JSON.stringify(payload)
        });
        const data = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          const message = data?.error?.message || data?.message || data?.detail || `Sarvam TTS failed (${apiRes.status})`;
          return json(res, apiRes.status, {error:message});
        }
        if (!Array.isArray(data.audios) || !data.audios[0]) return json(res, 502, {error:"Sarvam returned no audio"});
        const audio = Buffer.from(data.audios[0], "base64");
        res.writeHead(200, {
          "Content-Type":"audio/wav",
          "Content-Length":audio.length,
          "Cache-Control":"no-store"
        });
        return res.end(audio);
      } catch (e) {
        console.error("Sarvam TTS error:", e);
        return json(res, 502, {error:e.message || "Sarvam TTS request failed"});
      }
    });
  }

  if (req.method === "POST" && u.pathname === "/api/speech-to-text") {
    return readBody(req, async (err, body) => {
      if (err) return json(res, 400, {error:"Invalid JSON body"});
      if (!SARVAM_API_KEY) return json(res, 503, {error:"SARVAM_API_KEY is not configured"});
      if (!body.audio_base64) return json(res, 400, {error:"audio_base64 is required"});

      try {
        const base64 = String(body.audio_base64).replace(/^data:[^;]+;base64,/, "");
        const audioBuffer = Buffer.from(base64, "base64");
        if (!audioBuffer.length) return json(res, 400, {error:"Audio recording is empty"});

        const mimeType = String(body.mime_type || "audio/webm").split(";")[0] || "audio/webm";
        const extension = mimeType.includes("ogg") ? "ogg" : mimeType.includes("wav") ? "wav" : mimeType.includes("mp3") ? "mp3" : "webm";
        const formData = new FormData();
        formData.append("file", new Blob([audioBuffer], {type:mimeType}), `recording.${extension}`);
        formData.append("model", "saaras:v3");
        formData.append("mode", "transcribe");
        if (body.language_code) formData.append("language_code", body.language_code);

        const apiRes = await fetch("https://api.sarvam.ai/speech-to-text", {
          method: "POST",
          headers: {"api-subscription-key": SARVAM_API_KEY},
          body: formData
        });
        const data = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          const message = data?.error?.message || data?.message || data?.detail || `Sarvam STT failed (${apiRes.status})`;
          return json(res, apiRes.status, {error:message});
        }
        return json(res, 200, {
          transcript:data.transcript || "",
          language_code:data.language_code || body.language_code || null,
          request_id:data.request_id || null
        });
      } catch (e) {
        console.error("Sarvam STT error:", e);
        return json(res, 502, {error:e.message || "Sarvam STT request failed"});
      }
    });
  }

  let pathname = decodeURIComponent(u.pathname);
  if (pathname === "/") pathname = "/index.html";
  const safe = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, "");
  return serveFile(res, path.join(PUBLIC, safe));
});

function startServer(port) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE") {
      const fallback = port + 1;
      console.log(`\nPort ${port} is already in use. Trying port ${fallback}...`);
      startServer(fallback);
      return;
    }
    console.error("Could not start server:", err);
    process.exit(1);
  });

  server.listen(port, () => {
    console.log(`\nSBI Voice Banking Assistant running at http://localhost:${port}`);
    console.log(`Sarvam API: ${SARVAM_API_KEY ? "configured" : "NOT configured"}`);
    console.log("Open that address in Chrome/Edge and allow microphone access.\n");
  });
}

startServer(Number(PORT));
