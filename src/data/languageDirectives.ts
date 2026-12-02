// Strict 14-Language Output Directives & Localized Instant Responses for S.S AI Study Guru
// Guarantees that whichever language is selected by the user, ALL replies strictly match that language regardless of prompt input language.

export interface LanguageDirectiveInfo {
  code: string;
  label: string;
  script: string;
  rule: string;
  wikiLang: string;
}

export const LANGUAGE_DIRECTIVES: Record<string, LanguageDirectiveInfo> = {
  hinglish: {
    code: "hinglish",
    label: "Hinglish / Roman Urdu",
    script: "Latin script (Roman Urdu / Hinglish conversational style)",
    rule: "Write in natural, friendly Roman Urdu / Hinglish using Latin letters (e.g., 'Newton ka teesra qanoon yeh kehta hai...'). Keep technical terms accurate.",
    wikiLang: "en",
  },
  hindi: {
    code: "hindi",
    label: "Hindi (हिन्दी)",
    script: "Devanagari script (देवनागरी लिपि)",
    rule: "Write the entire response strictly in clean, standard Hindi using Devanagari script (हिन्दी). Keep math symbols/chemical formulas standard.",
    wikiLang: "hi",
  },
  english: {
    code: "english",
    label: "English",
    script: "Standard Academic English (Latin script)",
    rule: "Write the entire response strictly in clear, formal, textbook-grade English. Never mix Hinglish or Hindi/Urdu words unless explaining a literal proper noun.",
    wikiLang: "en",
  },
  kashmiri: {
    code: "kashmiri",
    label: "Kashmiri (کٲشُر)",
    script: "Kashmiri Perso-Arabic script (کٲشُر رسم الخط)",
    rule: "Write the entire response strictly in natural, clear Kashmiri (کٲشُر) using standard Kashmiri Perso-Arabic script.",
    wikiLang: "ur",
  },
  urdu: {
    code: "urdu",
    label: "Urdu (اردو)",
    script: "Urdu Perso-Arabic script (اردو رسم الخط)",
    rule: "Write the entire response strictly in standard, fluent Urdu using Urdu script (اردو).",
    wikiLang: "ur",
  },
  punjabi: {
    code: "punjabi",
    label: "Punjabi (ਪੰਜਾਬੀ)",
    script: "Gurmukhi script (ਗੁਰਮੁਖੀ)",
    rule: "Write the entire response strictly in clear Punjabi using Gurmukhi script (ਪੰਜਾਬੀ).",
    wikiLang: "pa",
  },
  sindhi: {
    code: "sindhi",
    label: "Sindhi (سنڌي)",
    script: "Sindhi Arabic script (سنڌي رسم الخط)",
    rule: "Write the entire response strictly in clear Sindhi using standard Sindhi Arabic script (سنڌي).",
    wikiLang: "sd",
  },
  pashto: {
    code: "pashto",
    label: "Pashto (پښتو)",
    script: "Pashto Arabic script (پښتو رسم الخط)",
    rule: "Write the entire response strictly in clear Pashto using Pashto Arabic script (پښتو).",
    wikiLang: "ps",
  },
  bengali: {
    code: "bengali",
    label: "Bengali (বাংলা)",
    script: "Bengali script (বাংলা লিপি)",
    rule: "Write the entire response strictly in fluent Bengali using Bengali script (বাংলা).",
    wikiLang: "bn",
  },
  gujarati: {
    code: "gujarati",
    label: "Gujarati (ગુજરાતી)",
    script: "Gujarati script (ગુજરાતી લિપિ)",
    rule: "Write the entire response strictly in fluent Gujarati using Gujarati script (ગુજરાતી).",
    wikiLang: "gu",
  },
  marathi: {
    code: "marathi",
    label: "Marathi (मराठी)",
    script: "Devanagari Marathi script (मराठी देवनागरी)",
    rule: "Write the entire response strictly in fluent Marathi using Devanagari script (मराठी).",
    wikiLang: "mr",
  },
  tamil: {
    code: "tamil",
    label: "Tamil (தமிழ்)",
    script: "Tamil script (தமிழ் எழுத்து)",
    rule: "Write the entire response strictly in fluent Tamil using Tamil script (தமிழ்).",
    wikiLang: "ta",
  },
  telugu: {
    code: "telugu",
    label: "Telugu (తెలుగు)",
    script: "Telugu script (తెలుగు లిపి)",
    rule: "Write the entire response strictly in fluent Telugu using Telugu script (తెలుగు).",
    wikiLang: "te",
  },
  arabic: {
    code: "arabic",
    label: "Arabic (العربية)",
    script: "Modern Standard Arabic script (العربية الفصحى)",
    rule: "Write the entire response strictly in clear, eloquent Modern Standard Arabic (العربية). Never switch to English or Urdu.",
    wikiLang: "ar",
  },
};

export function getLanguageDirective(language: string = "hinglish"): LanguageDirectiveInfo {
  const key = String(language || "hinglish").toLowerCase().trim();
  return LANGUAGE_DIRECTIVES[key] || LANGUAGE_DIRECTIVES.hinglish;
}

export function buildStrictLanguageInstructionBlock(language: string = "hinglish"): string {
  const info = getLanguageDirective(language);
  return `STRICT OUTPUT LANGUAGE LOCK:
- Selected Output Language: ${info.label}
- Required Script: ${info.script}
- Directive: ${info.rule}
- CRITICAL: Even if the user types their question in English, Hinglish, Urdu, Hindi, or any other language, you MUST translate and write your ENTIRE answer strictly in ${info.label} (${info.script}). Keep only standard section headings (**Answer:**, **Explain:**) or translate bullet explanations fully into ${info.label}.`;
}

export function wrapQueryWithLanguageLock(query: string, language: string = "hinglish"): string {
  const info = getLanguageDirective(language);
  return `[Output Language Lock: Respond strictly in ${info.label} (${info.script}), regardless of which language the question below is written in.]\n\nUser Question: ${query}`;
}

export function getLocalizedOwnerResponse(language: string = "hinglish"): string {
  const key = String(language || "hinglish").toLowerCase().trim();
  switch (key) {
    case "english":
      return `**Answer:** The Founder and Owner of **S.S AI Study Guru** is **SHAHID AHMAD SHEIKH**.

**Explain:**
• **Founder & Creator:** **SHAHID AHMAD SHEIKH** designed and built this educational and legal learning platform.
• **Mission:** To provide every student and citizen with fast, accurate step-by-step learning across Science, Mathematics, Competitive Exams, Legal Drafting, and Practical Training Labs.
• **Key Modules:** Study Guru Chat, AI PDF Study, 5-Minute Cheat Sheets, Civil Court Pleadings, Homework Scanner, and Hands-On Training Arena.`;
    case "urdu":
      return `**Answer:** **S.S AI Study Guru** کے بانی اور اونر (Founder & Owner) **شاہد احمد شیخ (SHAHID AHMAD SHEIKH)** ہیں۔

**Explain:**
• **بانی و خالق:** جناب **شاہد احمد شیخ (SHAHID AHMAD SHEIKH)**۔
• **پلیٹ فارم کا مشن:** طلبہ اور شہریوں کو سائنس، ریاضی، قانون، سول کورٹ ڈرافٹنگ اور امتحانی تیاری کے لیے تیز، مستند اور آسان تعلیمی مدد فراہم کرنا۔
• **اہم فیچرز:** AI اسٹڈی گرو چیٹ، PDF اسٹڈی، 5-Minute Cheat Sheets، سول کورٹ درخواستیں اور ٹریننگ لیبز۔`;
    case "hindi":
      return `**Answer:** **S.S AI Study Guru** के संस्थापक और ओनर (Founder & Owner) **शाहिद अहमद शेख (SHAHID AHMAD SHEIKH)** हैं।

**Explain:**
• **संस्थापक एवं निर्माता:** **शाहिद अहमद शेख (SHAHID AHMAD SHEIKH)**।
• **मिशन:** छात्रों को गणित, विज्ञान, कानून (BNS एवं सिविल कोर्ट ड्राफ्टिंग), और प्रतियोगी परीक्षाओं की सरल व सटीक तैयारी कराना।
• **विशेष टूल्स:** AI स्टडी गुरु चैट, AI PDF स्टडी, 5-Minute Cheat Sheets, होमवर्क स्कैनर और प्रैक्टिकल ट्रेनिंग लैब्स।`;
    case "arabic":
      return `**Answer:** مؤسس ومالك منصة **S.S AI Study Guru** هو **شاهد أحمد شيخ (SHAHID AHMAD SHEIKH)**.

**Explain:**
• **المؤسس والمبتكر:** **شاهد أحمد شيخ (SHAHID AHMAD SHEIKH)**.
• **الرسالة التعليمية:** توفير شرح أكاديمي واضح وسريع للطلاب في العلوم والرياضيات والقانون والاختبارات التنافسية.
• **أبرز الأدوات:** المساعد الدراسي الذكي، دراسة ملفات PDF، ملخصات المراجعة السريعة، ومختبرات التدريب العملي.`;
    case "kashmiri":
      return `**Answer:** **S.S AI Study Guru** ہٕند بٲنی تہٕ مالِک **شاہد احمد شیخ (SHAHID AHMAD SHEIKH)** چھِ۔

**Explain:**
• **بٲنی تہٕ خالق:** **شاہد احمد شیخ (SHAHID AHMAD SHEIKH)**۔
• **مقصد:** طلبہِ تہٕ لوٗکَن خٲطرٕ سائنس، ریاضی، قانون تہٕ امتحانن ہٕنز آسان تہٕ تیز مدد فراہم کرُن۔
• **خاص ٹولز:** اسٹڈی گرو چیٹ، PDF اسٹڈی، 5 منٹ چِٹ شیٹ تہٕ عملی ٹریننگ لیبز۔`;
    case "punjabi":
      return `**Answer:** **S.S AI Study Guru** ਦੇ ਸੰਸਥਾਪਕ ਅਤੇ ਮਾਲਕ **ਸ਼ਾਹਿਦ ਅਹਿਮਦ ਸ਼ੇਖ (SHAHID AHMAD SHEIKH)** ਹਨ।

**Explain:**
• **ਸੰਸਥਾਪਕ:** **ਸ਼ਾਹਿਦ ਅਹਿਮਦ ਸ਼ੇਖ (SHAHID AHMAD SHEIKH)**।
• **ਮਿਸ਼ਨ:** ਵਿਦਿਆਰਥੀਆਂ ਨੂੰ ਵਿਗਿਆਨ, ਗਣਿਤ, ਕਾਨੂੰਨ ਅਤੇ ਪ੍ਰੀਖਿਆਵਾਂ ਦੀ ਆਸਾਨ ਤੇ ਸਟੀਕ ਤਿਆਰੀ ਪ੍ਰਦਾਨ ਕਰਨਾ।`;
    case "sindhi":
      return `**Answer:** **S.S AI Study Guru** جو باني ۽ مالڪ **شاهد احمد شيخ (SHAHID AHMAD SHEIKH)** آهي.

**Explain:**
• **باني:** **شاهد احمد شيخ (SHAHID AHMAD SHEIKH)**.
• **مقصد:** شاگردن کي سائنس، رياضي، قانون ۽ امتحانن جي تياري لاءِ آسان ۽ تيز مدد فراهم ڪرڻ.`;
    case "pashto":
      return `**Answer:** د **S.S AI Study Guru** بنسټګر او مالک **شاهد احمد شیخ (SHAHID AHMAD SHEIKH)** دی.

**Explain:**
• **بنسټګر:** **شاهد احمد شیخ (SHAHID AHMAD SHEIKH)**.
• **موخه:** زده کوونکو ته د ساینس، ریاضي، قانون او ازموینو د چمتووالي لپاره اسانه او کره مرسته برابرول.`;
    case "bengali":
      return `**Answer:** **S.S AI Study Guru**-এর প্রতিষ্ঠাতা ও স্বত্বাধিকারী হলেন **শাহিদ আহমদ শেখ (SHAHID AHMAD SHEIKH)**।

**Explain:**
• **প্রতিষ্ঠাতা:** **শাহিদ আহমদ শেখ (SHAHID AHMAD SHEIKH)**।
• **লক্ষ্য:** শিক্ষার্থীদের বিজ্ঞান, গণিত, আইন এবং পরীক্ষার প্রস্তুতির জন্য সহজ ও নির্ভুল সহায়তা প্রদান করা।`;
    case "gujarati":
      return `**Answer:** **S.S AI Study Guru** ના સ્થાપક અને માલિક **શાહિદ અહમદ શેખ (SHAHID AHMAD SHEIKH)** છે.

**Explain:**
• **સ્થાપક:** **શાહિદ અહમદ શેખ (SHAHID AHMAD SHEIKH)**.
• **ધ્યેય:** વિદ્યાર્થીઓને વિજ્ઞાન, ગણિત, કાયદો અને પરીક્ષાની તૈયારી માટે સરળ અને સચોટ માર્ગદર્શન પૂરું પાડવું.`;
    case "marathi":
      return `**Answer:** **S.S AI Study Guru** चे संस्थापक आणि मालक **शाहिद अहमद शेख (SHAHID AHMAD SHEIKH)** आहेत.

**Explain:**
• **संस्थापक:** **शाहिद अहमद शेख (SHAHID AHMAD SHEIKH)**.
• **उद्देश:** विद्यार्थ्यांना विज्ञान, गणित, कायदा आणि स्पर्धा परीक्षांची सोपी व अचूक तयारी उपलब्ध करून देणे.`;
    case "tamil":
      return `**Answer:** **S.S AI Study Guru** செயலியின் நிறுவனர் மற்றும் உரிமையாளர் **ஷாஹித் அஹ்மத் ஷேக் (SHAHID AHMAD SHEIKH)** ஆவார்.

**Explain:**
• **நிறுவனர்:** **ஷாஹித் அஹ்மத் ஷேக் (SHAHID AHMAD SHEIKH)**.
• **நோக்கம்:** மாணவர்களுக்கு அறிவியல், கணிதம், சட்டம் மற்றும் தேர்வுத் தயாரிப்பில் எளிய மற்றும் துல்லியமான வழிகாட்டுதலை வழங்குவது.`;
    case "telugu":
      return `**Answer:** **S.S AI Study Guru** వ్యవస్థాపకుడు మరియు యజమాని **షాహిద్ అహ్మద్ షేక్ (SHAHID AHMAD SHEIKH)**.

**Explain:**
• **వ్యవస్థాపకుడు:** **షాహిద్ అహ్మద్ షేక్ (SHAHID AHMAD SHEIKH)**.
• **లక్ష్యం:** విద్యార్థులకు సైన్స్, గణితం, చట్టం మరియు పరీక్షల తయారీలో సులభమైన, ఖచ్చితమైన సహాయాన్ని అందించడం.`;
    default:
      return `**Answer:** **S.S AI Study Guru** ke Founder aur Owner **SHAHID AHMAD SHEIKH** hain.

**Explain:**
• **Founder & Creator:** **SHAHID AHMAD SHEIKH**
• **Mission by Shahid Ahmad Sheikh:** Students ko Maths, Physics, Chemistry, Biology, Law (BNS & Civil Court Pleadings), English aur General Knowledge bilkul aasan aur accurate andaz mein sikhana.
• **Special Features:** 5-Minute Visual Cheat Sheets, AI PDF Study, Civil Pleadings, aur Practical Training Labs.`;
  }
}

export function getLocalizedGreetingResponse(language: string = "hinglish"): string {
  const key = String(language || "hinglish").toLowerCase().trim();
  switch (key) {
    case "english":
      return `**Answer:** Hello and welcome! I am **S.S AI Study Guru**, ready to help with your studies, exams, and questions.

**Explain:**
• **Created By:** Founded by **SHAHID AHMAD SHEIKH**.
• **How I Can Help:** Science, Mathematics, Exam Prep, PDF Study, Coding, and Civil Law education.
• **Get Started:** Type any question below — I will reply strictly in **English**.`;
    case "urdu":
      return `**Answer:** وعلیکم السلام و خوش آمدید! میں **S.S AI Study Guru** ہوں اور آپ کی تعلیم و رہنمائی کے لیے حاضر ہوں۔

**Explain:**
• **تخلیق کار:** **شاہد احمد شیخ (SHAHID AHMAD SHEIKH)**۔
• **مضامین:** سائنس، ریاضی، قانون (BNS/سول کورٹ)، انگریزی اور امتحانی تیاری۔
• **شروع کریں:** اپنا کوئی بھی سوال نیچے لکھیں، میں آپ کو خالص **اردو** میں جواب دوں گا۔`;
    case "hindi":
      return `**Answer:** नमस्ते! **S.S AI Study Guru** में आपका स्वागत है। बताइए, आज पढ़ाई में किस विषय पर मदद चाहिए?

**Explain:**
• **निर्माता:** **शाहिद अहमद शेख (SHAHID AHMAD SHEIKH)**।
• **सहायता:** गणित, विज्ञान, कानून (BNS/सिविल कोर्ट), और परीक्षा की तैयारी।
• **शुरू करें:** नीचे अपना कोई भी सवाल लिखें — मैं आपको शुद्ध **हिन्दी** में उत्तर दूँगा।`;
    case "arabic":
      return `**Answer:** أهلاً وسهلاً بك! أنا **S.S AI Study Guru**، ومستعد لمساعدتك في دراستك وأسئلتك الآن.

**Explain:**
• **المؤسس:** **شاهد أحمد شيخ (SHAHID AHMAD SHEIKH)**.
• **المجالات:** العلوم، الرياضيات، القانون، اللغات، والتحضير للاختبارات.
• **ابدأ الآن:** اكتب سؤالك في الأسفل وسأجيبك دائماً باللغة **العربية**.`;
    case "kashmiri":
      return `**Answer:** سلام تہٕ خوش آمدید! بہٕ چُھس **S.S AI Study Guru**، تُہندِ پرَنایَس مَنٛز مدد خٲطرٕ تیار۔

**Explain:**
• **بٲنی:** **شاہد احمد شیخ (SHAHID AHMAD SHEIKH)**۔
• **شروع کٔریو:** پنُن سوال بۄنہٕ لیکھیو، بہٕ دِمہٕ جواب **کٲشُر** زبانہِ مَنٛز۔`;
    case "punjabi":
      return `**Answer:** ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਤੇ ਜੀ ਆਇਆਂ ਨੂੰ! ਮੈਂ **S.S AI Study Guru** ਹਾਂ। ਦੱਸੋ ਅੱਜ ਪੜ੍ਹਾਈ ਵਿੱਚ ਕਿਸ ਵਿਸ਼ੇ 'ਤੇ ਮਦਦ ਚਾਹੀਦੀ ਹੈ?

**Explain:**
• **ਸੰਸਥਾਪਕ:** **ਸ਼ਾਹਿਦ ਅਹਿਮਦ ਸ਼ੇਖ (SHAHID AHMAD SHEIKH)**।
• **ਸ਼ੁਰੂ ਕਰੋ:** ਹੇਠਾਂ ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ, ਮੈਂ **ਪੰਜਾਬੀ** ਵਿੱਚ ਜਵਾਬ ਦਿਆਂਗਾ।`;
    case "sindhi":
      return `**Answer:** اسلام عليڪم ۽ ڀليڪار! مان **S.S AI Study Guru** آهيان. ٻڌايو اڄ پڙهائي ۾ ڪهڙي مدد گهرجي؟

**Explain:**
• **باني:** **شاهد احمد شيخ (SHAHID AHMAD SHEIKH)**.
• **شروع ڪريو:** هيٺ پنهنجو سوال لکو، مان **سنڌي** ۾ جواب ڏيندس.`;
    case "pashto":
      return `**Answer:** سلامونه او ښه راغلاست! زه **S.S AI Study Guru** یم او ستاسو د زده کړې مرستې ته چمتو یم.

**Explain:**
• **بنسټګر:** **شاهد احمد شیخ (SHAHID AHMAD SHEIKH)**.
• **پیل وکړئ:** خپله پوښتنه لاندې ولیکئ، زه به یې په **پښتو** ژبه ځواب درکړم.`;
    case "bengali":
      return `**Answer:** নমস্কার ও সালাম! আমি **S.S AI Study Guru**। আজ পড়াশোনার কোন বিষয়ে আপনার সাহায্য চাই?

**Explain:**
• **প্রতিষ্ঠাতা:** **শাহিদ আহমদ শেখ (SHAHID AHMAD SHEIKH)**।
• **শুরু করুন:** নিচে আপনার প্রশ্ন লিখুন, আমি সম্পূর্ণ **বাংলায়** উত্তর দেব।`;
    case "gujarati":
      return `**Answer:** નમસ્તે! **S.S AI Study Guru** માં આપનું સ્વાગત છે. આજે અભ્યાસમાં કયા વિષયમાં મદદ જોઈએ છે?

**Explain:**
• **સ્થાપક:** **શાહિદ અહમદ શેખ (SHAHID AHMAD SHEIKH)**.
• **શરૂ કરો:** નીચે તમારો પ્રશ્ન લખો, હું **ગુજરાતી**માં જવાબ આપીશ.`;
    case "marathi":
      return `**Answer:** नमस्कार! **S.S AI Study Guru** मध्ये आपले स्वागत आहे. आज अभ्यासात कोणत्या विषयावर मदत हवी आहे?

**Explain:**
• **संस्थापक:** **शाहिद अहमद शेख (SHAHID AHMAD SHEIKH)**.
• **सुरुवात करा:** खाली तुमचा प्रश्न लिहा, मी **मराठी** भाषेत उत्तर देईन.`;
    case "tamil":
      return `**Answer:** வணக்கம்! **S.S AI Study Guru**-க்கு உங்களை வரவேற்கிறோம். இன்று படிப்பில் எந்தப் பாடத்தில் உதவி தேவை?

**Explain:**
• **நிறுவனர்:** **ஷாஹித் அஹ்மத் ஷேக் (SHAHID AHMAD SHEIKH)**.
• **தொடங்குங்கள்:** கீழே உங்கள் கேள்வியை எழுதுங்கள், நான் **தமிழில்** பதில் தருவேன்.`;
    case "telugu":
      return `**Answer:** నమస్కారం! **S.S AI Study Guru**కి స్వాగతం. ఈ రోజు చదువులో ఏ అంశంలో సహాయం కావాలి?

**Explain:**
• **వ్యవస్థాపకుడు:** **షాహిద్ అహ్మద్ షేక్ (SHAHID AHMAD SHEIKH)**.
• **ప్రారంభించండి:** క్రింద మీ ప్రశ్నను వ్రాయండి, నేను **తెలుగులో** సమాధానం ఇస్తాను.`;
    default:
      return `**Answer:** Hello & Welcome! Main **S.S AI Study Guru** hoon. Aapki padhai ya sawaal mein kis tarah madad karoon?

**Explain:**
• **Created By:** Designed & Founded by **SHAHID AHMAD SHEIKH**.
• **Capabilities:** Maths, Science, Law (BNS & Civil Pleadings), Coding aur Exam Cheat Sheets.
• **Start Learning:** Niche apna sawaal likhein — main aapke liye step-by-step solve karunga!`;
  }
}

export function getLocalizedOfflineFallback(cleanQ: string, language: string = "hinglish"): string {
  const key = String(language || "hinglish").toLowerCase().trim();
  const safeQ = cleanQ || "Topic";
  switch (key) {
    case "english":
      return `**Answer:** Study & Knowledge Guide for **"${safeQ}"** (Offline Mode):

**Explain:**
• **Core Principle:** Break this concept into definition, governing rule/formula, and one practical example for clear exam recall.
• **Instant Revision:** Connect to internet for full AI streaming, or open **"5-Min Cheat Sheet"** above for structured revision points.`;
    case "urdu":
      return `**Answer:** سوال **"${safeQ}"** کے متعلق تعلیمی رہنمائی:

**Explain:**
• **بنیادی نکتہ:** اس موضوع کے بنیادی درسی اصول، تعریف اور مثال کو مرحلہ وار سمجھیں۔
• **مطالعہ کی سہولت:** مکمل AI جواب کے لیے انٹرنیٹ سے منسلک ہوں یا اوپر **"5-Min Cheat Sheet"** استعمال کریں۔`;
    case "hindi":
      return `**Answer:** प्रश्न **"${safeQ}"** के लिए अध्ययन मार्गदर्शन:

**Explain:**
• **मुख्य तथ्य:** इस विषय की परिभाषा, मूल नियम और एक व्यावहारिक उदाहरण क्रमशः याद रखें।
• **सहायता:** विस्तृत उत्तर के लिए इंटरनेट कनेक्ट करें या ऊपर **"5-Min Cheat Sheet"** का उपयोग करें।`;
    case "arabic":
      return `**Answer:** دليل دراسي موجز حول **"${safeQ}"**:

**Explain:**
• **الفكرة الأساسية:** قسّم هذا الموضوع إلى تعريف واضح، وقاعدة أو قانون رئيسي، ومثال تطبيقي لسهولة الحفظ.
• **المراجعة السريعة:** يمكنك الاتصال بالإنترنت للحصول على الشرح الذكي الكامل أو استخدام أداة **"5-Min Cheat Sheet"**.`;
    case "kashmiri":
      return `**Answer:** سوال **"${safeQ}"** خٲطرٕ تعلیمی رہنمائی:

**Explain:**
• **بنیادی نُکتہ:** یَتھ موضوعَس تعریف، اصول تہٕ مثالہِ سۭتؠ سمجھِو۔
• **مدد:** مکمل AI جواب خٲطرٕ انٹرنیٹ آن کٔریو یا **"5-Min Cheat Sheet"** استعمال کٔریو۔`;
    case "punjabi":
      return `**Answer:** **"${safeQ}"** ਬਾਰੇ ਅਧਿਐਨ ਮਾਰਗਦਰਸ਼ਨ:

**Explain:**
• **ਮੁੱਖ ਨੁਕਤਾ:** ਇਸ ਵਿਸ਼ੇ ਦੀ ਪਰਿਭਾਸ਼ਾ, ਮੁੱਖ ਨਿਯਮ ਅਤੇ ਇੱਕ ਉਦਾਹਰਨ ਕ੍ਰਮਵਾਰ ਯਾਦ ਰੱਖੋ।`;
    case "sindhi":
      return `**Answer:** **"${safeQ}"** بابت مطالعاتي رهنمائي:

**Explain:**
• **بنيادي نقطو:** هن موضوع جي تعريف، قانون ۽ مثال کي ترتيب سان سمجهو.`;
    case "pashto":
      return `**Answer:** د **"${safeQ}"** په اړه تعلیمي لارښود:

**Explain:**
• **بنسټیزه نقطه:** د دې موضوع تعریف، اصلي قاعده او یوه بېلګه په ترتیب سره مطالعه کړئ.`;
    case "bengali":
      return `**Answer:** **"${safeQ}"** সম্পর্কিত অধ্যয়ন নির্দেশিকা:

**Explain:**
• **মূল ধারণা:** এই বিষয়ের সংজ্ঞা, মূল সূত্র/নিয়ম এবং একটি বাস্তব উদাহরণ ধাপে ধাপে মনে রাখুন।`;
    case "gujarati":
      return `**Answer:** **"${safeQ}"** માટે અભ્યાસ માર્ગદર્શન:

**Explain:**
• **મુખ્ય મુદ્દો:** આ વિષયની વ્યાખ્યા, મુખ્ય નિયમ અને એક ઉદાહરણ ક્રમશઃ યાદ રાખો.`;
    case "marathi":
      return `**Answer:** **"${safeQ}"** साठी अभ्यास मार्गदर्शन:

**Explain:**
• **मुख्य मुद्दा:** या विषयाची व्याख्या, मूळ नियम आणि एक उदाहरण टप्प्याटप्प्याने समजून घ्या.`;
    case "tamil":
      return `**Answer:** **"${safeQ}"** குறித்த கல்வி வழிகாட்டுதல்:

**Explain:**
• **முக்கியக் கருத்து:** இந்தப் பாடத்தின் வரையறை, அடிப்படை விதி மற்றும் ஒரு உதாரணத்தை படிப்படியாகப் படியுங்கள்.`;
    case "telugu":
      return `**Answer:** **"${safeQ}"** గురించి అధ్యయన మార్గదర్శకం:

**Explain:**
• **ప్రధాన అంశం:** ఈ అంశం యొక్క నిర్వచనం, ప్రధాన సూత్రం మరియు ఒక ఉదాహరణను వరుసగా నేర్చుకోండి.`;
    default:
      return `**Answer:** **"${safeQ}"** ke mutalliq comprehensive study & knowledge guide:

**Explain:**
• **Core Knowledge:** Is topic ke mutalliq factual aur textbook reference ko step-by-step yaad rakhein.
• **Study Assistance:** Kisi bhi specific detail ya formula ke liye aap internet connect kar sakte hain ya **"5-Min Cheat Sheet"** use kar sakte hain.`;
  }
}
