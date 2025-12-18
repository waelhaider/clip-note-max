// إشعار بسيط يختفي تلقائيًا
function showToast(message) {
  try {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    document.body.appendChild(el);
    // force reflow لتفعيل الانتقال
    void el.offsetWidth;
    el.style.opacity = '1';
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 200);
    }, 2000);
  } catch {}
}

// التحكم بحجم خط محرر الملاحظة وتخزينه
function getEditFontPx() {
  const prefs = safeLocalStorageGet('fontPrefs', {});
  return parseInt(prefs.edit || 20, 10);
}
function setEditFontPx(px) {
  const clamped = Math.max(10, Math.min(48, parseInt(px, 10) || 20));
  document.documentElement.style.setProperty('--edit-font-size', clamped + 'px');
  const prefs = safeLocalStorageGet('fontPrefs', {});
  prefs.edit = clamped;
  safeLocalStorageSet('fontPrefs', prefs);
}
function increaseEditFont() {
  try {
    const currentSize = getEditFontPx();
    const newSize = Math.min(48, currentSize + 1);
    setEditFontPx(newSize);

    console.log(`تم تكبير خط نافذة التحرير إلى ${newSize}px`);
    showToast(`تم تكبير الخط إلى ${newSize}px ✅`);
  } catch (error) {
    console.error('خطأ في تكبير الخط:', error);
    showToast('❌ خطأ في تكبير الخط');
  }
}

function decreaseEditFont() {
  try {
    const currentSize = getEditFontPx();
    const newSize = Math.max(10, currentSize - 1);
    setEditFontPx(newSize);

    console.log(`تم تصغير خط نافذة التحرير إلى ${newSize}px`);
    showToast(`تم تصغير الخط إلى ${newSize}px ✅`);
  } catch (error) {
    console.error('خطأ في تصغير الخط:', error);
    showToast('❌ خطأ في تصغير الخط');
  }
}
// --- دعم التراجع والإعادة أثناء تحرير الملاحظة ---
let editUndoStack = [];
let editRedoStack = [];

const editTextarea = () => document.getElementById("editTextarea");

function undoEditText() {
  if (editUndoStack.length > 0) {
    editRedoStack.push(editTextarea().innerHTML);
    const prev = editUndoStack.pop();
    editTextarea().innerHTML = prev;
  }
}

function redoEditText() {
  if (editRedoStack.length > 0) {
    editUndoStack.push(editTextarea().innerHTML);
    const next = editRedoStack.pop();
    editTextarea().innerHTML = next;
  }
}

// مراقبة التغييرات في textarea أثناء التحرير
function setupEditTextareaHistory() {
     editUndoStack = [];
     editRedoStack = [];
     const textarea = editTextarea();
     let lastValue = textarea.innerHTML;
     textarea.oninput = function() {
       editUndoStack.push(lastValue);
       lastValue = textarea.innerHTML;
       // عند أي إدخال جديد، امسح redoStack
       editRedoStack = [];

       // تنسيق تلقائي للنص العربي والإنجليزي فقط (بدون تحديث تموضع الصور)
       autoFormatTextDirection(textarea);
     };
   }
// قائمة نقل الملاحظة إلى لوحة أخرى
function toggleMoveMenu(button, index) {
  // إزالة أي قائمة نقل موجودة مسبقًا
  document.querySelectorAll('div[data-movemenu]').forEach(m => m.remove());

  // إنشاء قائمة النقل
  const moveMenuBox = document.createElement("div");
  moveMenuBox.setAttribute('data-movemenu', '1');
  moveMenuBox.classList.add('move-menu');
  moveMenuBox.style.width = '140px'; // عرض أقل للقائمة

  // أزرار النقل . كلمة نقل الى
  for (const tabId in tabNames) {
    if (tabId !== currentTab && tabId !== "trash" && tabId !== "settings") {
      const btn = document.createElement("button");
      btn.textContent = `إلى ${tabNames[tabId]}`;
      btn.onclick = function(e) {
        e.stopPropagation();
        moveNoteToTab(index, tabId);
        moveMenuBox.remove();
      };
      moveMenuBox.appendChild(btn);
    }
  }


  // أضف قائمة النقل إلى الجسم الرئيسي للصفحة لتظهر خارج الحاوية
  document.body.appendChild(moveMenuBox);
  moveMenuBox.style.position = 'fixed';
  moveMenuBox.style.left = '10px'; // وضعها على الجانب الأيسر لتكون ملاصقة للقائمة الرئيسية
  moveMenuBox.style.right = 'auto';

  // حساب موضع القائمة باستخدام getBoundingClientRect للدقة
  const btnRect = button.getBoundingClientRect();

  // عرض القائمة مؤقتًا لحساب ارتفاعها الفعلي
  moveMenuBox.style.visibility = 'hidden';
  moveMenuBox.style.display = 'block';
  const menuHeight = Math.min(moveMenuBox.offsetHeight, 300); // حد أقصى للارتفاع
  moveMenuBox.style.visibility = '';
  moveMenuBox.style.display = '';

  // حساب المساحة المتاحة
  const spaceBelow = window.innerHeight - btnRect.bottom;
  const spaceAbove = btnRect.top;

  let topPosition;

  // إذا كانت المساحة تحت الزر كافية، ضع القائمة هناك
  if (spaceBelow >= menuHeight) {
    topPosition = btnRect.bottom + 5; // مسافة صغيرة من الزر
  }
  // إذا كانت المساحة فوق الزر كافية، ضع القائمة هناك
  else if (spaceAbove >= menuHeight) {
    topPosition = btnRect.top - menuHeight - 5; // مسافة صغيرة من الزر
  }
  // إذا لم تكن المساحة كافية في أي مكان، ضع القائمة في أفضل موضع ممكن
  else {
    // ضع القائمة تحت الزر مع تمرير داخلي
    topPosition = btnRect.bottom + 5;

    // تأكد من أن القائمة لا تخرج من الشاشة
    const maxTop = window.innerHeight - menuHeight - 10;
    if (topPosition > maxTop) {
      topPosition = maxTop;
    }
  }

  moveMenuBox.style.top = topPosition + 'px';

  // إغلاق القائمة عند الضغط خارجها
  setTimeout(() => {
    function closeMenuOnClick(e) {
      if (!moveMenuBox.contains(e.target)) {
        moveMenuBox.remove();
        document.removeEventListener('mousedown', closeMenuOnClick);
      }
    }
    document.addEventListener('mousedown', closeMenuOnClick);
  }, 0);
}

  // حذف اللوحة الحالية مع حماية لوحة المحذوفات
  async function deleteCurrentTab() {
  if (currentTab === "trash" || currentTab === 'settings' || currentTab === 'home') {
    alert("❌ لا يمكن حذف المحذوفات أو الإعدادات أو الرئيسية.");
    return;
  }
    
    // طلب كتابة اسم اللوحة للتأكيد
    const currentTabName = tabNames[currentTab];
    const userInput = prompt(`⚠️ تحذير: سيتم حذف اللوحة "${currentTabName}" وجميع ملاحظاتها نهائياً!\n\nلتأكيد الحذف، اكتب اسم اللوحة بالضبط:\n"${currentTabName}"`);
    
    // التحقق من مطابقة الاسم المدخل
    if (userInput === null) {
      // المستخدم ضغط إلغاء
      return;
    }
    
    if (userInput.trim() !== currentTabName) {
      alert("❌ الاسم المدخل غير مطابق. تم إلغاء عملية الحذف.");
      return;
    }
    
    // حذف اسم اللوحة والملاحظات
    delete tabNames[currentTab];
    delete notes[currentTab];
    await saveTabNamesToIndexedDB();
    await saveNotesToIndexedDB();
    // تفعيل أول لوحة متاحة (عدا المحذوفة)
    const tabIds = Object.keys(tabNames).filter(id => id !== currentTab);
    const nextTab = tabIds.length > 0 ? tabIds[0] : "trash";
    renderTabs();
    switchTab(nextTab);
    alert("✅ تم حذف اللوحة بنجاح");
  }


// 🧠 تهيئة IndexedDB والبيانات
async function initializeData() {
  try {
    await initIndexedDB();

    // Check if data exists in IndexedDB
    let notesData = await getFromIndexedDB('notesData', 'notes');
    let tabNamesData = await getFromIndexedDB('tabNamesData', 'tabNames');

    if (!notesData || !tabNamesData) {
      // Migrate from localStorage or create default
      const localNotes = safeLocalStorageGet("notes", null);
      const localTabNames = safeLocalStorageGet("tabNames", null);

      if (localNotes && localTabNames) {
        // Migrate existing data
        notesData = {};
        for (const [tabId, tabNotes] of Object.entries(localNotes)) {
          notesData[tabId] = [];
          for (let note of tabNotes) {
            if (typeof note === 'object' && note.text) {
              note = { ...note, text: await migrateImagesFromLocalStorage(note.text) };
            } else if (typeof note === 'string') {
              note = await migrateImagesFromLocalStorage(note);
            }
            notesData[tabId].push(note);
          }
        }
        tabNamesData = localTabNames;
        console.log('Migrating data from localStorage to IndexedDB');
      } else {
        // Create default data
        notesData = {
          "home": [
            { text: "يسعدني انجاز هذا العمل الذي حلمت به ༻ wael Ai ༺ ", createdAt: new Date().toISOString() },
            { text: "لو خيروني بينك وبين عيني , لقلك فداك .. وهل يفيدني بصري إن لن أراك", createdAt: new Date().toISOString() }
          ],
          "1": [],
          "2": [],
          "trash": []
        };
        tabNamesData = {
          "home": "الرئيسية", "1": "برومبيت", "2": "اعمال", "settings": "اعدادات", "trash": "المحذوفات"
        };
      }

      // Store in IndexedDB
      await putToIndexedDB('notesData', notesData, 'notes');
      await putToIndexedDB('tabNamesData', tabNamesData, 'tabNames');
    }

    notes = notesData;
    tabNames = tabNamesData;

  } catch (error) {
    console.error('Error initializing data:', error);
    // Fallback to localStorage
    notes = safeLocalStorageGet("notes", {
      "home": [
        { text: "يسعدني انجاز هذا العمل الذي حلمت به ༻ wael Ai ༺ ", createdAt: new Date().toISOString() },
        { text: "لو خيروني بينك وبين عيني , لقلك فداك .. وهل يفيدني بصري إن لن أراك", createdAt: new Date().toISOString() }
      ],
      "trash": []
    });
    tabNames = safeLocalStorageGet("tabNames", {
      "home": "الرئيسية", "settings": "اعدادات", "trash": "المحذوفات"
    });
  }
}

// إصلاح مشكلة Firefox مع localStorage
try {
  // محاولة كتابة وقراءة بسيطة للتأكد من عمل localStorage
  localStorage.setItem('test', 'test');
  localStorage.removeItem('test');
} catch (e) {
  console.warn('localStorage غير متاح، قد تكون في وضع التصفح الخفي أو متصفح قديم');
  // في حالة عدم توفر localStorage، سنستخدم متغيرات عامة كبديل
  window.fallbackStorage = {
    notes: JSON.parse(JSON.stringify({
      "home": [], "trash": []
    })),
    tabNames: JSON.parse(JSON.stringify({
      "home": "الرئيسية", "settings": "اعدادات", "trash": "المحذوفات"
    }))
  };
}

let notes, tabNames, currentTab = "home";

// IndexedDB setup
let db;
const DB_NAME = 'ClipNoteDB';
const DB_VERSION = 2;

function initIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error('IndexedDB error:', request.error);
      reject(request.error);
    };

    request.onsuccess = () => {
      db = request.result;
      console.log('IndexedDB initialized');
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      const oldVersion = event.oldVersion;

      // If upgrading from version 1, delete old stores
      if (oldVersion < 2) {
        if (db.objectStoreNames.contains('notes')) {
          db.deleteObjectStore('notes');
        }
      }

      // Object store for notes data
      if (!db.objectStoreNames.contains('notesData')) {
        db.createObjectStore('notesData');
      }

      // Object store for tab names
      if (!db.objectStoreNames.contains('tabNamesData')) {
        db.createObjectStore('tabNamesData');
      }

      // Object store for images
      if (!db.objectStoreNames.contains('images')) {
        db.createObjectStore('images', { keyPath: 'id' });
      }
    };
  });
}

// Utility functions for IndexedDB
function getFromIndexedDB(storeName, key) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('IndexedDB not initialized'));
      return;
    }
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function putToIndexedDB(storeName, value, key) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('IndexedDB not initialized'));
      return;
    }
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = key ? store.put(value, key) : store.put(value);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getAllFromIndexedDB(storeName) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('IndexedDB not initialized'));
      return;
    }
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveNotesToIndexedDB() {
  try {
    await putToIndexedDB('notesData', notes, 'notes');
  } catch (error) {
    console.error('Error saving notes to IndexedDB:', error);
  }
}

async function saveTabNamesToIndexedDB() {
  try {
    await putToIndexedDB('tabNamesData', tabNames, 'tabNames');
  } catch (error) {
    console.error('Error saving tabNames to IndexedDB:', error);
  }
}

async function loadImageSrc(imageId) {
  try {
    const imageData = await getFromIndexedDB('images', imageId);
    return imageData ? imageData.base64 : '';
  } catch (error) {
    console.error('Error loading image:', error);
    return '';
  }
}

async function migrateImagesFromLocalStorage(noteText) {
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = noteText;
  const images = tempDiv.querySelectorAll('img');

  for (const img of images) {
    if (img.src.startsWith('data:image/') && !img.dataset.imageId) {
      // Generate ID and store
      const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      await putToIndexedDB('images', {
        id: imageId,
        base64: img.src,
        originalBase64: img.dataset.originalSrc || img.src
      });
      img.dataset.imageId = imageId;
      img.removeAttribute('src'); // Remove src, will be loaded later
      img.removeAttribute('data-original-src');
    }
  }

  return tempDiv.innerHTML;
}

// دالة آمنة للوصول إلى localStorage
function safeLocalStorageGet(key, defaultValue) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : defaultValue;
  } catch (e) {
    console.warn(`فشل في قراءة ${key} من localStorage:`, e);
    return window.fallbackStorage ? window.fallbackStorage[key] : defaultValue;
  }
}

// دالة آمنة لحفظ في localStorage
function safeLocalStorageSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    // تحقق من الحفظ
    const saved = localStorage.getItem(key);
    if (saved && JSON.parse(saved) !== null) {
      // تحديث البيانات الاحتياطية إذا كانت متوفرة
      if (window.fallbackStorage) {
        window.fallbackStorage[key] = JSON.parse(JSON.stringify(value));
      }
      return true;
    } else {
      throw new Error('Failed to verify save');
    }
  } catch (e) {
    console.warn(`فشل في حفظ ${key} في localStorage:`, e);
    // حفظ في الذاكرة كبديل
    if (window.fallbackStorage) {
      window.fallbackStorage[key] = JSON.parse(JSON.stringify(value));
    }
    return false;
  }
}


// 🧩 عرض ازرار التبويبات في الأعلى
function renderTabs() {
  const tabContainer = document.getElementById("tabContainer");
  tabContainer.innerHTML = "";

  let firstTabId = null;

  // أنشئ حاوية داخلية للتمرير للتبويبات فقط
  const scrollWrap = document.createElement('div');
  scrollWrap.className = 'tabs-scroll';

  // الحصول على الترتيب المحفوظ أو الافتراضي
  const savedOrder = safeLocalStorageGet('tabOrder', null);
  let ordered;

  if (savedOrder && Array.isArray(savedOrder)) {
    // استخدام الترتيب المحفوظ، مع التأكد من وجود التبويبات
    const savedNormal = savedOrder.filter(id => tabNames[id] && id !== 'trash' && id !== 'settings' && id !== 'home');
    // Get all normal tabs not in saved order
    const allNormal = Object.keys(tabNames).filter(id => id !== 'trash' && id !== 'settings' && id !== 'home');
    const missing = allNormal.filter(id => !savedNormal.includes(id));
    ordered = ['home', ...savedNormal, ...missing];
  } else {
    // الترتيب الافتراضي: الرئيسية ثم التبويبات العادية (مع إخفاء المحذوفات) ثم الإعدادات
    const normalKeys = Object.keys(tabNames).filter(id => id !== 'trash' && id !== 'settings' && id !== 'home');
    normalKeys.sort();
    ordered = ['home', ...normalKeys].filter(k => tabNames[k]);
  }

  ordered.forEach((key, idx) => {
    if (!firstTabId) firstTabId = key;
    const btn = document.createElement("button");
    btn.className = "tab-btn";
    btn.dataset.tab = key;
    btn.textContent = tabNames[key];
    btn.onclick = () => switchTab(key);
    scrollWrap.appendChild(btn);
  });

  // زر الإعدادات خارج منطقة التمرير
  const settingsBtn = document.createElement('button');
  settingsBtn.className = 'tab-btn settings-tab';
  settingsBtn.dataset.tab = 'settings';
  settingsBtn.textContent = '🛡️'; // أيقونة ترس بدل النص🛠️/🛡️⚙️
  settingsBtn.title = 'إعدادات';
                                             // حجم زر اعدادات
  settingsBtn.style.padding = '1px 2px'; // هنا حجم مربع زر الاعدادات,الحشوة
  settingsBtn.style.fontSize = '20px'; // هنا حجم مربع زر الاعدادات
  settingsBtn.style.lineHeight = '1'; // هنا حجم مربع زر الاعدادات
  settingsBtn.style.minWidth = 'auto'; // هنا حجم مربع زر الاعدادات
  settingsBtn.style.height = '30px'; // هنا حجم مربع زر الاعدادات,الارتفاع
  settingsBtn.onclick = (e) => { e.stopPropagation(); toggleSettingsMenu(settingsBtn); };

  // زر المحذوفات - إضافة زر المحذوفات إلى شريط التبويبات
  const trashBtn = document.createElement('button');
  trashBtn.className = 'tab-btn trash-tab';
  trashBtn.dataset.tab = 'trash';
  trashBtn.textContent = '🗑️';
  trashBtn.title = 'المحذوفات';
  trashBtn.style.padding = '1px 3px';
  trashBtn.style.fontSize = '11px';
  trashBtn.style.lineHeight = '1';
  trashBtn.style.minWidth = 'auto';
  trashBtn.style.height = '30px';
  trashBtn.onclick = () => switchTab('trash');

  tabContainer.appendChild(scrollWrap);
  tabContainer.appendChild(settingsBtn);
return firstTabId;
}

// 🔄 تغيير التبويب عند الضغط
function switchTab(tabId) {
  // تحديث التاب
  currentTab = tabId;
  // إزالة التمييز من كل الأزرار
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.classList.remove("active");
  });
  // تمييز الزر النشط
  const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
  if (activeBtn) activeBtn.classList.add("active");

  // إخفاء أو إظهار عناصر الواجهة حسب التبويب
  const textarea = document.getElementById("textarea");
  const newNoteInput = document.getElementById("newNoteInput");
  const uploadImageBtn = document.getElementById("uploadImageBtn");
  const controlDiv = document.querySelector(".pt-1.pb-1.px-12.bg-white.border-b.flex.flex-nowrap");
  const trashHeader = document.getElementById("trashHeader");

  if (currentTab === "trash") {
    // إخفاء مربع الإدخال وأزرار التحكم في لوحة المحذوفات
    if (textarea) textarea.style.display = "none";
    if (newNoteInput) newNoteInput.style.display = "none";
    if (uploadImageBtn) uploadImageBtn.style.display = "none";
    if (controlDiv) controlDiv.style.display = "none";
    // إظهار عنوان المحذوفات
    if (trashHeader) {
      trashHeader.style.display = "block";
      trashHeader.innerHTML = "<h2 style='text-align: center; font-size: 0.8em; font-weight: bold; color:rgb(255, 255, 255); margin: 0% -25% 0px -25%; padding: 1px 1px; background-color: #a25bbc; border-radius: 4px; border: 1px solid #a25bbc; position: fixed; top: 47px; left: 37%; right: 37%; z-index: 100;'>المحذوفات</h2>";
    }
  } else {
    // إظهار مربع الإدخال وأزرار التحكم في اللوحات العادية
    if (textarea) textarea.style.display = "";
    if (newNoteInput) newNoteInput.style.display = "";
    if (uploadImageBtn) uploadImageBtn.style.display = "";
    if (controlDiv) controlDiv.style.display = "";
    // إخفاء عنوان المحذوفات
    if (trashHeader) trashHeader.style.display = "none";
  }

  // عرض الملاحظات الخاصة بالتبويب
  renderNotes();
}
// 🎯 تمييز التبويب النشط بصريًا
function updateActiveFirstTab() {
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === currentTab);
  });
}
// تفعيل أول تبويب تلقائيًا عند تحميل الصفحة
function activateFirstTab() {
  const firstTab = document.querySelector(".tab-btn");
  if (firstTab) {
    const tabId = firstTab.getAttribute("data-tab");
    switchTab(tabId); // يعرض الملاحظات ويُفعّل الزر
  }
}


// وظيفة عرض الصورة بحجمها الكامل
async function showImageModal(imageSrc) {
  // حفظ موضع التمرير
  imageModalScrollY = window.scrollY;

  // إضافة حالة للسجل لدعم السحب للإغلاق
  history.pushState({modal: 'image'}, '', '');

  // إنشاء النافذة إذا لم تكن موجودة
  let modal = document.getElementById('imageModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'imageModal';
    modal.className = 'image-modal-overlay';
    modal.innerHTML = `
      <div class="image-modal-content">
        <button onclick="closeImageModal()" class="image-modal-close">✖</button>
        <img class="image-modal-img" src="" alt="صورة مكبرة">
      </div>
    `;
    document.body.appendChild(modal);

    // إغلاق عند الضغط خارج الصورة
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeImageModal();
      }
    });

    // دعم السحب للإغلاق على الجوال
    let startX = 0;
    modal.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
    });
    modal.addEventListener('touchend', (e) => {
      const endX = e.changedTouches[0].clientX;
      const diffX = endX - startX;
      // سحب لليمين
      if (diffX > 100) {
        closeImageModal();
      }
    });
  }

  // البحث عن الصورة الأصلية للحصول على المصدر الكامل
  const noteImg = document.querySelector(`img[src="${imageSrc}"]`);
  let modalSrc = imageSrc;

  if (noteImg && noteImg.dataset.imageId) {
    // Load original image from IndexedDB
    try {
      const imageData = await getFromIndexedDB('images', noteImg.dataset.imageId);
      if (imageData && imageData.originalBase64) {
        modalSrc = imageData.originalBase64;
      }
    } catch (error) {
      console.error('Error loading original image:', error);
    }
  } else if (noteImg && noteImg.dataset.originalSrc) {
    modalSrc = noteImg.dataset.originalSrc;
  }

  // تعيين مصدر الصورة
  const img = modal.querySelector('.image-modal-img');
  img.src = modalSrc;

  // عرض النافذة
  modal.classList.remove('hidden');
  document.body.classList.add('modal-open');
}

// وظيفة إغلاق نافذة الصورة
function closeImageModal() {
  const modal = document.getElementById('imageModal');
  if (modal) {
    modal.classList.add('hidden');
    document.body.classList.remove('modal-open');
    window.scrollTo(0, imageModalScrollY);
    imageModalScrollY = 0;
  }
}

// 🧩 رندر نوت         ازرار نسخ,تحرير,حذف,نقل

function renderNotes() {
  const container = document.getElementById("notesContainer");
  container.innerHTML = "";
  if (!notes[currentTab]) notes[currentTab] = [];

  notes[currentTab].forEach((item, index) => {
    let text = item;
    let from = null;
    let createdAt = null;
    // إذا كنا في المحذوفات، العنصر كائن
    if (currentTab === "trash" && typeof item === "object" && item !== null) {
      text = item.text;
      from = item.from;
      createdAt = item.createdAt || null;
    }
    // في اللوحات العادية: قد تكون الملاحظة نصًا خامًا أو كائنًا
    if (currentTab !== "trash" && typeof item === "object" && item !== null) {
      text = item.text;
      createdAt = item.createdAt || null;
    }
    const div = document.createElement("div");   
 
                // (تقليل الهامش بين الملاحظات mb)(pt=المسافة بين النص وأعلى الملاحظة من جوا
    div.className = "note-box relative bg-[#f3f1fa] border shadow-sm pt-2 mb-1 rounded";
    div.setAttribute('data-index', index);
    div.style.display = "flex";
    div.style.flexDirection = "column";

    // إنشاء العناصر يدويًا
    const span = document.createElement("span");
    span.className = "note-preview break-words";

    // التحقق من وجود تموضع محفوظ للصور في هذه الملاحظة
    let modifiedText = text;
    if (typeof item === "object" && item.imagePositions) {
      // تطبيق تموضع الصور المحفوظ
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = text;

      const images = tempDiv.querySelectorAll('img');
      images.forEach(img => {
        const imgSrc = img.src;
        if (item.imagePositions[imgSrc]) {
          const positionInfo = item.imagePositions[imgSrc];
          img.className = positionInfo.class || 'inline';

          // تطبيق التموضع المطلق إذا كان موجوداً
          if (positionInfo.position) {
            if (img.className.includes('position-absolute') && !img.className.includes('position-top') && !img.className.includes('position-bottom')) {
              img.style.top = positionInfo.position.top + 'px';
              img.style.left = positionInfo.position.left + 'px';
            }
          }
        }
      });

      modifiedText = tempDiv.innerHTML;
    }

    // إزالة <br> بعد حاوية الصور لتجنب السطر الفارغ في العرض
    let displayText = modifiedText.replace(/<\/div><br\s*\/?>/gi, '</div>');

    // تحديد اتجاه النص حسب اللغة
    updateNoteTextDirectionAndFont(span);

    span.innerHTML = displayText; // استخدام innerHTML لعرض الصور بدلاً من textContent

    div.appendChild(span);

    // إنشاء حاوية للصور في الملاحظات إذا كانت هناك صور
    const tempDivForImages = document.createElement('div');
    tempDivForImages.innerHTML = displayText;
    const noteImages = tempDivForImages.querySelectorAll('img');
    if (noteImages.length > 0) {
      const imagesContainer = document.createElement('div');
      imagesContainer.className = 'note-images-container';
      noteImages.forEach(img => {
        imagesContainer.appendChild(img);
      });
      div.insertBefore(imagesContainer, span);
      // إزالة الصور من النص
      span.innerHTML = tempDivForImages.innerHTML.replace(/<img[^>]*>/gi, '');
    }

    // تحديث اتجاه النص بعد ضبط innerHTML النهائي
    updateNoteTextDirectionAndFont(span);

    // إضافة event listeners للصور بعد إدراج المحتوى وتحميل الصور
    setTimeout(async () => {
      const images = div.querySelectorAll('img'); // تغيير إلى البحث في div بدلاً من span
      for (const img of images) {
        if (img.dataset.imageId) {
          // Load image from IndexedDB
          const src = await loadImageSrc(img.dataset.imageId);
          if (src) {
            img.src = src;
            styleNoteImage(img);
          }
        }
        img.addEventListener('click', (e) => {
          e.stopPropagation(); // منع توسع الملاحظة
          showImageModal(img.src);
        });
      }
    }, 0);

    div.appendChild(span);

    span.onclick = () => {
      // تبديل توسع الملاحظة الحالية
      span.classList.toggle("expanded");

      // إضافة التأثير للملاحظة الحالية إذا كانت موسعة
      if (span.classList.contains('expanded')) {
        span.closest('.note-box').classList.add('expanded');
      } else {
        span.closest('.note-box').classList.remove('expanded');
      }
    };

    // مكان كلمة منقول من في المحذوفات
    if (currentTab === "trash" && from) {
      const fromDiv = document.createElement("div");
      fromDiv.style.fontSize = "12px";
      fromDiv.style.color = "#888";
      fromDiv.style.marginTop = "4px";
      fromDiv.textContent = `من : ${from}`;
      span.appendChild(fromDiv);
    }

    // سطر معلومات الوقت تحت كل ملاحظة

    const meta = document.createElement("div");
meta.className = "note-meta";

if (createdAt) {
  try {
    const d = new Date(createdAt);

    const parts = new Intl.DateTimeFormat('en-US', {
      calendar: 'gregory',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).formatToParts(d);

    // استخراج الأجزاء
    const day = parts.find(p => p.type === 'day')?.value;
    const month = parts.find(p => p.type === 'month')?.value;
    const year = parts.find(p => p.type === 'year')?.value;
    const hour = parts.find(p => p.type === 'hour')?.value;
    const minute = parts.find(p => p.type === 'minute')?.value;
    const dayPeriod = parts.find(p => p.type === 'dayPeriod')?.value;

    // تنسيق مخصص: اليوم/الشهر/السنة 🕒 الساعة:الدقيقة
    const dateStr = `${day}/${month}/${year}🕒${hour}:${minute} ${dayPeriod}`;

    meta.textContent = ` ${dateStr}`;
  } catch {
    meta.textContent = "";
  }
}
     

    const menuContainer = document.createElement("div");
    menuContainer.className = "relative";
    // لا حاجة لهوامش أو تخطيطات لأن الزر متموضع مطلقًا عبر CSS
    menuContainer.style.marginTop = "0";
    menuContainer.style.display = "";
    menuContainer.style.justifyContent = "";

    const menuToggle = document.createElement("button");
    menuToggle.className = "menu-toggle"; // تقريب الزر من الحافة، إزالة الهوامش الجانبية
    menuToggle.textContent = "✍️";
    menuToggle.addEventListener("click", function(e) {
      e.stopPropagation();
      toggleMenu(menuToggle);
    });

    const menu = document.createElement("div");
    menu.className = "action-menu hidden absolute left-full top-0 bg-[#d0c4f6] border rounded-lg shadow-lg z-1";

    // زر نسخ
    const copyBtn = document.createElement("button");
    copyBtn.className = "block w-full text-right px-3 py-2 hover:bg-gray-100";
    copyBtn.textContent = "📚 نسخ";
    copyBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      copyText(index);
      menu.classList.add("hidden");
    });

    // زر تحرير
    const editBtn = document.createElement("button");
    editBtn.className = "block w-full text-right px-3 py-2 hover:bg-gray-100";
    editBtn.textContent = "✏️ تحرير";
    editBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      openEditModal(index);
      menu.classList.add("hidden");
    });

    // زر ترجمة
    const translateBtn = document.createElement("button");
    translateBtn.className = "block w-full text-right px-3 py-2 hover:bg-gray-100";
    translateBtn.textContent = "🌐 ترجمة";
    translateBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      translateNote(index);
      menu.classList.add("hidden");
    });

    // زر حذف
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "block w-full text-right px-3 py-2 text-red-600 hover:bg-red-100";
    deleteBtn.textContent = "🗑️ حذف";
    deleteBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      deleteText(index);
      menu.classList.add("hidden");
    });

    // زر نقل
    const moveDiv = document.createElement("div");
    moveDiv.className = "relative";
    const moveBtn = document.createElement("button");
    moveBtn.className = "block w-full text-left px-3 py-2 hover:bg-gray-100";
    moveBtn.textContent = "📦 نقل";
    moveBtn.addEventListener("click", function(e) {
      e.stopPropagation();
      e.preventDefault();
      toggleMoveMenu(moveBtn, index);
    });
    moveDiv.appendChild(moveBtn);

    // تجميع القائمة
    menu.appendChild(copyBtn);
    menu.appendChild(editBtn);
    menu.appendChild(translateBtn);
    menu.appendChild(deleteBtn);
    menu.appendChild(moveDiv);

    menuContainer.appendChild(menuToggle);
    menuContainer.appendChild(menu);

    div.appendChild(span);
    if (meta.textContent) {
      div.appendChild(meta);
    }

    // ضبط الحشوة السفلية ديناميكيًا بحسب عدد الأسطر المعروضة (1..3)
    // حتى لا يظهر فراغ زائد في حالة سطر واحد
    requestAnimationFrame(() => {
      try {
        const computed = window.getComputedStyle(span);
        const lineHeightPx = parseFloat(computed.lineHeight);
        const heightPx = span.getBoundingClientRect().height;
        if (lineHeightPx > 0) {
          const linesShown = Math.round(heightPx / lineHeightPx);
          // محاذاة متوازنة: 8px لسطر/سطرين (تساوي العلوية)، و24px عند 3 أسطر لإتاحة مكان للزر
          if (linesShown < 3) {
            div.style.paddingBottom = "4px";
          } else {
            div.style.paddingBottom = "5px"; //المسافة بين النص وسفل الملاحظة من جوا
          }
        }
      } catch {}
    });

    div.appendChild(menuContainer);
    container.appendChild(div);
  });
}

//حفظ الملاحظة الجديدة
async function saveNewNote() {
  const input = document.getElementById("newNoteInput");
  const imagesContainer = input.querySelector('.images-container');
  const textArea = input.querySelector('div[contenteditable="true"]') || input;
  let content = '';
  if (imagesContainer) content += imagesContainer.outerHTML;
  if (textArea) content += textArea.innerHTML.trim();
  content = content.trim();
  if (content) {
    // استخراج النص العادي للمقارنة (إزالة HTML)
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = content;
    const plainText = tempDiv.textContent || tempDiv.innerText || '';

    // التحقق من وجود النص في اللوحة الحالية
    let isDuplicate = false;
    for (const note of notes[currentTab]) {
      let existingText = (typeof note === "object" && note !== null) ? note.text : note;
      if (existingText) {
        // استخراج النص العادي من الملاحظة الموجودة
        const existingTempDiv = document.createElement('div');
        existingTempDiv.innerHTML = existingText;
        const existingPlainText = existingTempDiv.textContent || existingTempDiv.innerText || '';

        // مقارنة النصوص (تجاهل الفراغات الزائدة)
        if (existingPlainText.trim() === plainText.trim()) {
          isDuplicate = true;
          break;
        }
      }
    }

    if (isDuplicate) {
      showToast("⚠️ النص موجود فعلاً في هذه اللوحة");
      return;
    }

    const noteObj = { text: content, createdAt: new Date().toISOString() };
    notes[currentTab].unshift(noteObj); // أضف الملاحظة في البداية
    await saveNotesToIndexedDB();
    renderNotes();
    // مسح المحتوى
    if (imagesContainer) imagesContainer.innerHTML = '';
    if (textArea) textArea.innerHTML = '';
  }
}

// دعم الضغط على Enter لإضافة سطر جديد
function setupInputEnterKey() {
  const input = document.getElementById("newNoteInput");
  if (input) {
    const textArea = input.querySelector('div[contenteditable="true"]') || input;
    textArea.addEventListener("keydown", function(e) {
      if (e.key === "Enter" && !e.shiftKey) {
        // السماح بسلوك Enter الافتراضي (إضافة سطر جديد)
        // لا نحتاج لمنع الحدث الافتراضي
        return;
      }
    });

    // إضافة تنسيق تلقائي للنصوص عند الكتابة
    textArea.addEventListener("input", function() {
      updateInputTextDirectionAndFont(this);
    });

    // تطبيق التنسيق الأولي
    updateInputTextDirectionAndFont(textArea);
  }
}

// 📄 نسخ النص إلى الحافظة
function copyText(index) {
  const noteItem = notes[currentTab][index];
  let text = (noteItem && typeof noteItem === "object") ? (noteItem.text || "") : noteItem;

  // تحويل HTML إلى نص عادي مع الحفاظ على الأسطر الجديدة
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = text;

  // استبدال عناصر الأسطر الجديدة بأسطر جديدة حقيقية
  tempDiv.innerHTML = tempDiv.innerHTML
    .replace(/<br\s*\/?>/gi, '\n')  // استبدال <br> بـ \n
    .replace(/<\/div>/gi, '\n')      // استبدال نهاية <div> بـ \n
    .replace(/<\/p>/gi, '\n\n')      // استبدال نهاية <p> بـ \n\n
    .replace(/<div[^>]*>/gi, '')     // إزالة بداية <div>
    .replace(/<p[^>]*>/gi, '');      // إزالة بداية <p>

  text = tempDiv.textContent || tempDiv.innerText || "";

  navigator.clipboard.writeText(text || "");
  showToast("تم نسخ النص ✅");
}

// 🗑️ حذف النص من اللوحة
async function deleteText(index) {
  if (currentTab === "trash") {
    // حذف نهائي من المحذوفات
    if (confirm("⚠️ سيتم حذف هذا النص نهائيًا من المحذوفات. هل أنت متأكد؟")) {
      const deletedObj = notes[currentTab][index];
      notes[currentTab].splice(index, 1);
      undoStack.push({
        type: "delete",
        tabId: currentTab,
        text: deletedObj,
        index: index
      });
      redoStack = [];
      await saveNotesToIndexedDB();
      renderNotes();
    }
    return;
  }
  // نقل إلى المحذوفات مع حفظ اسم اللوحة الأصلية
  if (confirm("هل تريد نقل هذا النص إلى المحذوفات؟")) {
    const originalNote = notes[currentTab][index];
    const deletedText = (typeof originalNote === "object" && originalNote !== null) ? originalNote.text : originalNote;
    const trashFrom = tabNames[currentTab];
    const trashObj = {
      text: deletedText,
      from: trashFrom,
      createdAt: (typeof originalNote === "object" && originalNote !== null) ? originalNote.createdAt : undefined
    };
    notes["trash"].unshift(trashObj);
    notes[currentTab].splice(index, 1);
    undoStack.push({
      type: "delete",
      tabId: currentTab,
      text: deletedText,
      index: index,
      movedToTrash: true,
      trashFrom: trashFrom,
      originalNote: originalNote
    });
    redoStack = [];
    await saveNotesToIndexedDB();
    renderNotes();
  }
}
// 📋 فتح أو إغلاق قائمة الخيارات الزر الصغير
function toggleMenu(button) {
  const menu = button.nextElementSibling;
  const currentNoteBox = button.closest('.note-box');

  // إزالة التأثير من جميع الملاحظات الأخرى
  document.querySelectorAll('.note-box').forEach(box => {
    if (box !== currentNoteBox) {
      box.classList.remove('expanded');
    }
  });

  // إضافة التأثير للملاحظة الحالية
  if (currentNoteBox) {
    currentNoteBox.classList.add('expanded');
  }

  document.querySelectorAll(".action-menu").forEach(m => {
    if (m !== menu) m.classList.add("hidden");
  });

  const isHidden = menu.classList.contains("hidden");

  if (isHidden) {
    // فتح القائمة
    menu.classList.remove("hidden");
    menu.style.position = 'fixed';
    const btnRect = button.getBoundingClientRect();
    menu.style.right = '';
    menu.style.left = (btnRect.left + 30)+'px';
    // بعد قائمة نسخ تحرير عن الحافة
    menu.style.visibility = 'hidden';
    menu.style.display = 'block';
    // ...existing code...
    menu.style.display = '';
    menu.style.visibility = '';
    // حساب المساحة المتاحة فوق وتحت الزر
    const spaceBelow = window.innerHeight - btnRect.bottom;
    const spaceAbove = btnRect.top;
    const menuHeight = menu.offsetHeight;
    if (spaceBelow >= menuHeight) {
      menu.style.top = btnRect.bottom + 'px';
    } else if (spaceAbove >= menuHeight) {
      menu.style.top = (btnRect.top - menuHeight) + 'px';
    } else if (spaceBelow >= spaceAbove) {
      menu.style.top = (window.innerHeight - menuHeight - 4) + 'px';
    } else {
      menu.style.top = '4px';
    }

    // إضافة تأثير الانزلاق من جانب الزر
    requestAnimationFrame(() => {
      menu.style.transform = 'translateX(0)';
    });
  } else {
    // إغلاق القائمة مع تأثير سلس
    menu.style.transform = 'translateX(-100%)';
    setTimeout(() => {
      menu.classList.add("hidden");
    }, 400); // انتظار انتهاء الانتقال
  }
  // ...existing code...
}

// 🌙 تبديل الوضع الليلي
function toggleNightMode() {
  const body = document.body;
  const isNightMode = body.classList.contains('night');
  
  if (isNightMode) {
    body.classList.remove('night');
    safeLocalStorageSet('nightMode', 'false');
  } else {
    body.classList.add('night');
    safeLocalStorageSet('nightMode', 'true');
  }
}

// قائمة إعدادات منسدلة تضم: تصدير، استيراد، إضافة لوحة، تعديل اسم، حذف
function toggleSettingsMenu(anchorBtn) {
  // أغلق أي قوائم مفتوحة أخرى
  document.querySelectorAll('.menu, .action-menu').forEach(m => m.classList.add('hidden'));
  // إذا كانت موجودة سابقًا، احذفها ليصبح لدينا نسخة واحدة فقط
  const existing = document.querySelector('#settingsMenu');
  if (existing) existing.remove();

  const menu = document.createElement('div');
  menu.id = 'settingsMenu';
  menu.className = 'menu';
  menu.style.position = 'fixed';
  menu.style.transform = 'translateX(-100%)';

  function addItem(label, onClick) {
    const b = document.createElement('button');
    b.className = 'block w-full text-right px-3 py-2 hover:bg-gray-100';
    b.textContent = label;
    b.onclick = (e) => { e.stopPropagation(); onClick(); menu.remove(); };
    menu.appendChild(b);
  }

  // فتح المحذوفات في أعلى القائمة
  addItem('🗑️المحذوفات', () => switchTab('trash'));
  addItem('📤تصدير كامل', exportNotes);
  addItem('🔺 تصدير لوحة', exportCurrentTab);
  addItem('📥استيراد كامل', importNotes);
  addItem('🔻 استيراد لوحة', importTab);
  addItem('📄استيراد نص', importFromText); // استيراد من ملف نصي عادي
  addItem('➕إضافة لوحة', addNewTab);
  addItem('✏️تعديل لوحة', renameCurrentTab);
  addItem('🌙 وضع ليلي', toggleNightMode);
  addItem('🗑️حذف لوحة', deleteCurrentTab);
  addItem('🔀 ترتيب لوحات', openTabOrderModal);

  // زر حجم النص يفتح قائمة فرعية فيها + و - لكل نوع
  
  const fontBtn = document.createElement('button');
  fontBtn.className = 'font-size-btn block w-full text-center';
  fontBtn.textContent = 'حجم النص';
  const fontMenu = document.createElement('div');
  fontMenu.className = 'menu hidden';
  fontMenu.style.position = 'fixed';
  fontMenu.style.width = '145px';
  fontMenu.style.padding = '3px';

  function getCurrentPx(key, fallback) {
    const prefs = safeLocalStorageGet('fontPrefs', {});
    const v = prefs[key] || fallback;
    return parseInt(v, 10);
  }
  function setPx(key, px) {
    const prefs = safeLocalStorageGet('fontPrefs', {});
    prefs[key] = px;
    safeLocalStorageSet('fontPrefs', prefs);
    if (key === 'input') document.documentElement.style.setProperty('--input-font-size', px + 'px');
    if (key === 'note') document.documentElement.style.setProperty('--note-font-size', px + 'px');
    if (key === 'edit') document.documentElement.style.setProperty('--edit-font-size', px + 'px');
    if (key === 'tab') {
      document.documentElement.style.setProperty('--tab-font-size', px + 'px');
      console.log(`تم تطبيق --tab-font-size: ${px}px`);
    }
  }
  //تنسيق قائمة حجم النص
  function makeRow(label, key, fallbackPx) {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.justifyContent = 'space-between';
    row.style.gap = '0px';     // أبعاد مربع يحوي تكبير (ادخال,الملاحظات,اسم اللوحة
    row.style.padding = '1px'; // تباعد عمودي بين كلمات (ادخال الملاحظات,اسم اللوحة
    row.style.border = '1px solid #a25bbc';
    row.style.borderRadius= '8px'
    row.style.fontFamily='tahoma';
    row.style.margin = '0px';
    row.style.background = ' #ebe7f6';
    row.style.width = '100%';
    row.style.whiteSpace = 'nowrap';
    const title = document.createElement('div');
    title.textContent = label;
    title.style.fontSize = '15px';    //حجم خط (ادخال الملاحظات,اسم اللوحة
    title.style.padding = '3px 3px';  //تباعد عمودي بين مربعات الزائد والناقص
    row.appendChild(title);

    const controls = document.createElement('div');
    controls.style.display = 'flex';
    controls.style.gap = '2px'; // تقريب مربعي + و - افقيا

    const minus = document.createElement('button');
    minus.textContent = '−';
    minus.style.padding = '2px 8px';
    minus.style.border = '1px solid #ccc';
    minus.style.borderRadius = '4px';
    minus.style.fontSize = '20px'; // حجم الناقص
    minus.onclick = (e) => {
      e.stopPropagation();
      const current = getCurrentPx(key, fallbackPx);
      const next = Math.max(8, current - 1);
      setPx(key, next);
      console.log(`تم تقليل حجم ${key} إلى ${next}px`);
    };

    const plus = document.createElement('button');
    plus.textContent = '+';
    plus.style.padding = '2px 8px';
    plus.style.border = '1px solid #ccc';
    plus.style.borderRadius = '4px';
    plus.style.fontSize = '20px'; // حجم الزائد
    plus.onclick = (e) => {
      e.stopPropagation();
      const current = getCurrentPx(key, fallbackPx);
      const next = Math.min(40, current + 1);
      setPx(key, next);
      console.log(`تم زيادة حجم ${key} إلى ${next}px`);
    };

    controls.appendChild(plus);
    controls.appendChild(minus);
    row.appendChild(controls);
    fontMenu.appendChild(row);
  }

  makeRow('الإدخال', 'input', 14);
  makeRow('الملاحظات', 'note', 13);
  makeRow('اسم اللوحة', 'tab', 14);

  // تعديل عرض القائمة لتجنب السطر الثاني
  fontMenu.style.width = 'auto';
  fontMenu.style.minWidth = '150px';
  fontMenu.style.whiteSpace = 'nowrap';

  fontBtn.onclick = (e) => {
    e.stopPropagation();
    const r = fontBtn.getBoundingClientRect();
    fontMenu.style.left = (r.left + 115) +'px';
    fontMenu.style.top = (r.bottom - 75) + 'px';  // انزياح قائمة محتويات حجم النص لتحت
    if (fontMenu.classList.contains('hidden')) {
      fontMenu.classList.remove('hidden');
      // إضافة تأثير الانزلاق من جانب الزر
      requestAnimationFrame(() => {
        fontMenu.style.transform = 'translateX(0)';
      });
    } else {
      fontMenu.classList.add('hidden');
    }
  };

  // تطبيق تفضيلات الخط المحفوظة عند فتح القائمة لأول مرة
  (function applySavedFonts() {
    try {
      const prefs = safeLocalStorageGet('fontPrefs', {});
      if (prefs.input) document.documentElement.style.setProperty('--input-font-size', prefs.input + 'px');
      if (prefs.note) document.documentElement.style.setProperty('--note-font-size', prefs.note + 'px');
      if (prefs.edit) document.documentElement.style.setProperty('--edit-font-size', prefs.edit + 'px');
      if (prefs.tab) document.documentElement.style.setProperty('--tab-font-size', prefs.tab + 'px');
    } catch {}
  })();

  menu.appendChild(fontBtn);
  document.body.appendChild(menu);
  document.body.appendChild(fontMenu);

  document.body.appendChild(menu);
  const rect = anchorBtn.getBoundingClientRect();
  menu.style.left = (rect.left + 0)+'px';
  menu.style.top = (rect.bottom + 6) + 'px';

  // إضافة تأثير الانزلاق من جانب الزر
  requestAnimationFrame(() => {
    menu.style.transform = 'translateX(0)';
  });

  // اغلاق عند النقر خارج
  setTimeout(() => {
    function onDoc(e) {
      if (!menu.contains(e.target) && (!fontMenu || !fontMenu.contains(e.target))) {
        menu.remove();
        document.removeEventListener('mousedown', onDoc);
      }
    }
    document.addEventListener('mousedown', onDoc);
  }, 0);
}

// العثور على معرف لوحة بالاسم أو إنشاؤها إن لم توجد
async function findOrCreateTabByName(name) {
  // ابحث عن اسم مطابق
  for (const id in tabNames) {
    if (tabNames[id] === name) return id;
  }
  // لا تنشئ لوحات خاصة
  if (name === 'المحذوفات' || name === 'اعدادات') return null;
  // أنشئ معرفًا جديدًا
  let newId = 1;
  while (tabNames.hasOwnProperty(String(newId))) newId++;
  newId = String(newId);
  tabNames[newId] = name;
  notes[newId] = [];
  await saveTabNamesToIndexedDB();
  await saveNotesToIndexedDB();
  renderTabs();
  return newId;
}

// استيراد من ملف نصي بصيغة: سطر عنوان لوحة بين أقواس [اسم اللوحة] ثم ملاحظات تفصلها أسطر فارغة
async function importFromText() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.txt';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const text = String(reader.result || '');
        const lines = text.split(/\r?\n/);
        let currentTabName = null;
        let currentTabId = null;
        let buffer = [];

        function flushNote() {
          const content = buffer.join('\n').trim();
          if (!content) return;
          const noteObj = { text: content, createdAt: new Date().toISOString() };
          if (!currentTabId) {
            // إن لم يحدد تبويب بعد، ضعها في اللوحة الحالية
            currentTabId = currentTab;
          }
          if (!notes[currentTabId]) notes[currentTabId] = [];
          notes[currentTabId].push(noteObj); // نحافظ على ترتيب الملف من الأعلى للأسفل
          buffer = [];
        }

        for (let raw of lines) {
          const line = raw;
          const m = line.match(/^\s*\[(.+?)\]\s*$/);
          if (m) {
            // عنوان لوحة
            flushNote();
            currentTabName = m[1].trim();
            currentTabId = await findOrCreateTabByName(currentTabName);
            continue;
          }
          if (/^\s*$/.test(line)) {
            // سطر فارغ يفصل الملاحظات
            flushNote();
          } else {
            buffer.push(line);
          }
        }
        // آخر ملاحظة
        flushNote();

        await saveNotesToIndexedDB();
        await saveTabNamesToIndexedDB();
        renderTabs();
        // بعد الاستيراد، اعرض أول لوحة عادية إن وجدت
        const firstTab = Object.keys(tabNames).find(id => id !== 'settings' && id !== 'trash');
        if (firstTab) switchTab(firstTab);
        renderNotes();
        alert('✅ تم استيراد النصوص من الملف النصي وتوزيعها على التبويبات');
      } catch (err) {
        alert('❌ تعذر قراءة الملف النصي');
        console.error(err);
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

//                        تنفيذ نقل الملاحظة
async function moveNoteToTab(index, targetTabId) {
  let note = notes[currentTab][index];
  // إذا كنا في المحذوفات والملاحظة كائن، ننقل النص فقط
  if (currentTab === "trash" && typeof note === "object" && note !== null && note.text) {
    note = note.text;
  }
  notes[targetTabId].unshift(note);
  notes[currentTab].splice(index, 1);
  undoStack.push({
    type: "move",
    fromTab: currentTab,
    toTab: targetTabId,
    text: note,
    index: index
  });
  // عند أي عملية جديدة، امسح redoStack
  redoStack = [];
  await saveNotesToIndexedDB();
  renderNotes();
}


//نافذة تحرير النص المنبثقة 
// 📝 متغير لتخزين رقم النص الجاري تحريره
let editingIndex = null;
// متغير لتخزين النص الأصلي أثناء التحرير
let originalNoteContent = null;

// ✏️ فتح نافذة التحرير بالنص الكامل
function openEditModal(index) {
  editingIndex = index;
  let value = notes[currentTab][index];
  if (typeof value === "object" && value !== null) {
    value = value.text || "";
  }

  // حفظ النص الأصلي (مع الصور كما هو)
  originalNoteContent = value;

  // عرض المحتوى الكامل مع الصور (لكن الصور مخفية في CSS)
  const editTextarea = document.getElementById("editTextarea");
  if (editTextarea) {
    editTextarea.innerHTML = value; // عرض المحتوى كما هو مع الصور
    // تطبيق التنسيق التلقائي عند فتح النافذة
    autoFormatTextDirection(editTextarea);
  }
  // حفظ موضع التمرير قبل فتح النافذة
  modalScrollY = window.scrollY;
  document.body.style.top = -modalScrollY + 'px';

  // إضافة حالة للسجل لدعم السحب للإغلاق
  history.pushState({modal: 'edit'}, '', '');

  document.getElementById("editModal").classList.remove("hidden");
  document.body.classList.add("modal-open");
  isEditModalOpen = true;
  setupEditTextareaHistory();

  // دعم السحب للإغلاق على الجوال
  const editModal = document.getElementById("editModal");
  let startX = 0;
  editModal.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
  });
  editModal.addEventListener('touchend', (e) => {
    const endX = e.changedTouches[0].clientX;
    const diffX = endX - startX;
    if (diffX > 100) {
      closeEditModal();
    }
  });

  // تطبيق التنسيق التلقائي للنص فقط (بدون صور قابلة للسحب)
  setTimeout(() => {
    // تحديث تنسيق الصور بعد فتح النافذة (إذا كانت موجودة)
    updateImageStyles();
  }, 100); // تأخير لضمان تحميل DOM
}
// ❌ إغلاق نافذة التحرير
function closeEditModal() {
  const editModal = document.getElementById("editModal");
  if (editModal) {
    editModal.classList.add("hidden");
  }
  isEditModalOpen = false;
  editingIndex = null;
  originalNoteContent = null; // مسح النص الأصلي عند الإغلاق

  // إزالة قفل التمرير من الجسم عند إغلاق النافذة
  document.body.classList.remove("modal-open");
  document.body.style.top = '';
  window.scrollTo(0, modalScrollY);
  modalScrollY = 0;

  // تم تعطيل إزالة التحديد من الصور
}
// 💾 حفظ التعديل وتحديث اللوحة
async function saveEditedText() {
  try {
    // التحقق من أن نافذة التحرير مفتوحة
    if (!isEditModalOpen) {
      console.error('نافذة التحرير مغلقة');
      showToast('❌ نافذة التحرير مغلقة');
      return;
    }

    const editTextarea = document.getElementById("editTextarea");
    if (!editTextarea) {
      console.error('لم يتم العثور على editTextarea');
      showToast('❌ خطأ في العثور على منطقة التحرير');
      return;
    }

    const newContent = editTextarea.innerHTML.trim();
    if (!newContent) {
      console.error('المحتوى فارغ');
      showToast('❌ لا يوجد محتوى لحفظه');
      return;
    }

    if (editingIndex === null || editingIndex < 0) {
      console.error('editingIndex غير صالح:', editingIndex);
      showToast('❌ خطأ في فهرس الملاحظة');
      return;
    }

    // حفظ المحتوى في الملاحظة
    const item = notes[currentTab][editingIndex];
    if (item && typeof item === "object") {
      item.text = newContent;
      item.lastModified = new Date().toISOString();
    } else {
      notes[currentTab][editingIndex] = {
        text: newContent,
        createdAt: new Date().toISOString(),
        lastModified: new Date().toISOString()
      };
    }

    // تم تعطيل حفظ تموضع الصور في نافذة التحرير

    // تم حفظ التغييرات في الملاحظات الأصلية

    // حفظ في IndexedDB
    await saveNotesToIndexedDB();

    // حفظ فهرس الملاحظة المحررة
    const savedIndex = editingIndex;

    // إغلاق نافذة التحرير
    closeEditModal();

    // حفظ موضع التمرير الحالي بعد إغلاق النافذة
    const savedScrollY = window.scrollY;

    // منع القفز أثناء تحديث المحتوى
    document.body.style.position = 'fixed';
    document.body.style.top = -savedScrollY + 'px';
    document.body.style.width = '100%';

    // تحديث عرض الملاحظات
    renderNotes();

    // استعادة التمرير
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.width = '';

    // تمييز الملاحظة المحررة والتمرير إليها
    requestAnimationFrame(() => {
      const editedNote = document.querySelector(`.note-box[data-index="${savedIndex}"]`);
      if (editedNote) {
        // تمييز الملاحظة المحررة
        editedNote.classList.add('recently-edited');
        editedNote.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => {
          editedNote.classList.remove('recently-edited');
        }, 5000);
      }
    });

    showToast('تم حفظ التعديلات ✅');
    console.log('تم حفظ التعديلات بنجاح');

  } catch (error) {
    console.error('خطأ في حفظ التعديلات:', error);
    showToast('❌ خطأ في حفظ التعديلات: ' + error.message);
  }
}
//                     التراجع والاعادة
let undoStack = [];
let redoStack = [];

async function undoNote() {
  const last = undoStack.pop();
  if (!last) return;

  if (last.type === "move") {
    // ...نفس منطق النقل...
    const targetNotes = notes[last.toTab];
    const movedIndex = targetNotes.indexOf(last.text);
    if (movedIndex !== -1) targetNotes.splice(movedIndex, 1);
    if (!notes[last.fromTab]) notes[last.fromTab] = [];
    notes[last.fromTab].splice(last.index, 0, last.text);
    redoStack.push(last);
    currentTab = last.fromTab;
    renderTabs();
    switchTab(currentTab);
    await saveNotesToIndexedDB();
  } else if (last.type === "delete") {
    // استرجاع النص المحذوف
    if (last.movedToTrash) {
      // أزل النسخة من المحذوفات أولاً
      const trashList = notes["trash"] || [];
      const removeIndex = trashList.findIndex(function(item) {
        if (!(item && typeof item === "object")) return false;
        const sameText = item.text === last.text;
        const sameFrom = item.from === last.trashFrom;
        const sameCreated = (last.originalNote && last.originalNote.createdAt) ? item.createdAt === last.originalNote.createdAt : true;
        return sameText && sameFrom && sameCreated;
      });
      if (removeIndex !== -1) {
        trashList.splice(removeIndex, 1);
      }
    }
    if (!notes[last.tabId]) notes[last.tabId] = [];
    const noteToRestore = (last.originalNote !== undefined) ? last.originalNote : last.text;
    notes[last.tabId].splice(last.index, 0, noteToRestore);
    redoStack.push(last);
    currentTab = last.tabId;
    renderTabs();
    switchTab(currentTab);
    await saveNotesToIndexedDB();
  }
}


async function redoNote() {
  const redoAction = redoStack.pop();
  if (!redoAction) return;

  if (redoAction.type === "move") {
    // ...نفس منطق النقل...
    if (!notes[redoAction.fromTab]) notes[redoAction.fromTab] = [];
    const idx = notes[redoAction.fromTab].indexOf(redoAction.text);
    if (idx !== -1) notes[redoAction.fromTab].splice(idx, 1);
    if (!notes[redoAction.toTab]) notes[redoAction.toTab] = [];
    notes[redoAction.toTab].push(redoAction.text);
    undoStack.push(redoAction);
    currentTab = redoAction.toTab;
    renderTabs();
    switchTab(currentTab);
    await saveNotesToIndexedDB();
  } else if (redoAction.type === "delete") {
    // إعادة الحذف
    if (!notes[redoAction.tabId]) notes[redoAction.tabId] = [];
    notes[redoAction.tabId].splice(redoAction.index, 1);
    if (redoAction.movedToTrash) {
      // أعدها إلى المحذوفات كما في عملية الحذف الأصلية
      const trashObj = {
        text: redoAction.text,
        from: redoAction.trashFrom,
        createdAt: (redoAction.originalNote && redoAction.originalNote.createdAt) ? redoAction.originalNote.createdAt : undefined
      };
      notes["trash"].unshift(trashObj);
    }
    undoStack.push(redoAction);
    currentTab = redoAction.tabId;
    renderTabs();
    switchTab(currentTab);
    await saveNotesToIndexedDB();
  }
}
//                                 تصدير الملاحظات

async function exportNotes() {
  // Fetch all images
  let imagesData = {};
  try {
    const allImages = await getAllFromIndexedDB('images');
    allImages.forEach(img => {
      imagesData[img.id] = img;
    });
  } catch (error) {
    console.error('Error fetching images for export:', error);
  }

  const data = {
    notes: notes,
    tabNames: tabNames,
    images: imagesData
  };

  // 🕒 توليد التاريخ بصيغة YYYY-MM-DD
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateString = `${yyyy}-${mm}-${dd}`;

  // 📁 اسم الملف مع التاريخ
  const filename = `clip-note-pro-${dateString}.json`;

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

//                    استيراد الملاحظات
async function importNotes() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const imported = JSON.parse(reader.result);
        if (imported.notes && imported.tabNames) {
          notes = imported.notes;
          tabNames = imported.tabNames;
          await saveNotesToIndexedDB();
          await saveTabNamesToIndexedDB();

          // Import images if present
          if (imported.images) {
            for (const [id, imgData] of Object.entries(imported.images)) {
              await putToIndexedDB('images', imgData);
            }
          }

          renderTabs();
          switchTab("1");
          renderNotes();
          alert("✅ تم استيراد جميع اللوحات والملاحظات بنجاح");
        } else {
          alert("❌ الملف لا يحتوي على بيانات كاملة");
        }
      } catch {
        alert("❌ الملف غير صالح أو تالف");
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

// استيراد لوحة واحدة
async function importTab() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const importedTab = JSON.parse(reader.result);
        if (importedTab.tabName && importedTab.notes && Array.isArray(importedTab.notes)) {
          // إنشاء معرف جديد للوحة إذا كان الاسم موجود
          let newTabId = importedTab.tabId || findOrCreateTabByName(importedTab.tabName);

          // إذا كان المعرف موجود، أنشئ معرف جديد
          if (tabNames[newTabId] && newTabId !== importedTab.tabId) {
            let counter = 1;
            let baseName = importedTab.tabName;
            while (tabNames.hasOwnProperty(String(counter))) {
              counter++;
            }
            newTabId = String(counter);
            tabNames[newTabId] = baseName;
          } else {
            tabNames[newTabId] = importedTab.tabName;
          }

          // إضافة الملاحظات
          notes[newTabId] = importedTab.notes.map(note => ({
            text: note.text || note,
            createdAt: note.createdAt || new Date().toISOString(),
            lastModified: note.lastModified || new Date().toISOString()
          }));

          // Import images if present
          if (importedTab.images) {
            for (const [id, imgData] of Object.entries(importedTab.images)) {
              await putToIndexedDB('images', imgData);
            }
          }

          await saveTabNamesToIndexedDB();
          await saveNotesToIndexedDB();
          renderTabs();
          switchTab(newTabId);
          renderNotes();
          showToast(`✅ تم استيراد لوحة "${importedTab.tabName}" بنجاح`);
        } else {
          showToast("❌ الملف لا يحتوي على بيانات لوحة صحيحة");
        }
      } catch {
        showToast("❌ الملف غير صالح أو تالف");
      }
    };
    reader.readAsText(file);
  };
  input.click();
}
//                       اضافة لوحة
async function addNewTab() {
  const newName = prompt("🆕 أدخل اسم اللوحة الجديدة:");
  if (newName) {
    // توليد رقم معرف جديد لا يتكرر
    let newId = 1;
    while (tabNames.hasOwnProperty(String(newId))) {
      newId++;
    }
    newId = String(newId);
    tabNames[newId] = newName;
    notes[newId] = [];
    await saveTabNamesToIndexedDB();
    await saveNotesToIndexedDB();
    renderTabs();
    switchTab(newId);
  }
}
//                           تعديل اسم اللوحة الحالية
async function renameCurrentTab() {
  if (currentTab === "trash" || currentTab === 'settings' || currentTab === 'home') {
    alert("❌ لا يمكن إعادة تسمية هذه اللوحة.");
    return;
  }
  const currentName = tabNames[currentTab];
  const newName = prompt("✏️ أدخل الاسم الجديد للوحة:", currentName);
  if (newName && newName !== currentName) {
    tabNames[currentTab] = newName;
    await saveTabNamesToIndexedDB();
    renderTabs();
    updateActiveTab();
  }
}


// وظيفة تصغير الصورة إلى 25% من أبعادها الأصلية
function resizeImage(file, callback) {
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      // حساب الأبعاد الجديدة (25% من الأبعاد الأصلية)
      const newWidth = img.width * 0.25;
      const newHeight = img.height * 0.25;

      canvas.width = newWidth;
      canvas.height = newHeight;

      // رسم الصورة المصغرة مع الحفاظ على الجودة
      ctx.drawImage(img, 0, 0, newWidth, newHeight);

      // تحويل إلى base64
      const resizedDataUrl = canvas.toDataURL('image/jpeg', 0.9);
      callback(resizedDataUrl);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// وظيفة ضغط الصورة الأصلية لتوفير المساحة
function resizeImageForOriginal(file, callback) {
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const maxWidth = 800;
      const aspectRatio = img.height / img.width;
      const newWidth = Math.min(maxWidth, img.width);
      const newHeight = newWidth * aspectRatio;
      canvas.width = newWidth;
      canvas.height = newHeight;
      ctx.drawImage(img, 0, 0, newWidth, newHeight);
      const compressedDataUrl = canvas.toDataURL('image/jpeg', 1.0);
      callback(compressedDataUrl);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// تنسيق صور مربع الادخال 
function styleInputImage(img) {
  // إضافة فئة محددة للصور في مربع الإدخال لتسهيل التنسيق
  img.classList.add('input-image');

  const isMobile = window.innerWidth <= 768;
  img.style.height = '65px'; // ارتفاع ثابت لجميع الصور
  img.style.width = 'auto'; // عرض تلقائي للحفاظ على النسبة
  img.style.maxWidth = isMobile ? '98%' : '48%'; // حد أقصى للعرض
  img.style.objectFit = 'contain'; // الحفاظ على النسبة بدون قطع
  /*img.style.borderRadius = '6px';*/
  img.style.margin = '0px 0px 4px 0px'; // مسافة بين الصور
  img.style.border = '2px solid #ddd';
  img.style.borderRadius = '8px';
  img.style.boxShadow = '0 2px 4px rgba(0,0,0,0.5)';
  // إزالة cursor move لأن الصور لم تعد قابلة للسحب
}

// وظيفة تنسيق صور الملاحظات
function styleNoteImage(img) {
  const isMobile = window.innerWidth <= 768;
  img.style.height = '65px'; // ارتفاع ثابت لجميع الصور
  img.style.width = 'auto'; // عرض تلقائي للحفاظ على النسبة
  img.style.maxWidth = isMobile ? '98%' : '48%'; // حد أقصى للعرض
  img.style.objectFit = 'contain'; // الحفاظ على النسبة بدون قطع
  /*img.style.borderRadius = '6px';*/
  img.style.margin = '0px 0px 3px 0px'; // مسافة بين الصور
  img.style.border = '2px solid #ddd';
  img.style.borderRadius = '8px';
  img.style.boxShadow = '0 2px 4px rgba(0,0,0,0.5)';
  // إزالة cursor move لأن الصور لم تعد قابلة للسحب
}

// وظيفة إدراج الصورة في مربع الإدخال مع تحسينات الاستجابة
async function insertImageIntoInput(resizedDataUrl, originalDataUrl) {
  const input = document.getElementById('newNoteInput');
  if (!input) return;

  // Generate unique ID for the image
  const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);

  // Store in IndexedDB
  await putToIndexedDB('images', {
    id: imageId,
    base64: resizedDataUrl,
    originalBase64: originalDataUrl
  });

  const img = document.createElement('img');
  img.dataset.imageId = imageId;
  // Set a placeholder src initially
  img.src = resizedDataUrl; // Keep for immediate display

  // تحسين التنسيق حسب حجم الشاشة
  styleInputImage(img);

  //    حاوية صور مربع الادخال  
  try {
    let imagesContainer = input.querySelector('.images-container');
    if (!imagesContainer) {
      // إنشاء حاوية للصور إذا لم تكن موجودة
      imagesContainer = document.createElement('div');
      imagesContainer.className = 'images-container';
      imagesContainer.style.display = 'flex';
      imagesContainer.style.flexWrap = 'wrap';
      imagesContainer.style.justifyContent = 'left';
      imagesContainer.style.width = '70%';
      imagesContainer.style.float = 'left';
      imagesContainer.style.marginRight = '0px';
      // إنشاء فاصل بصري
      const separator = document.createElement('div');
      separator.style.width = '2px';
      separator.style.height = '200%';
      separator.style.backgroundColor = '#ddd';
      separator.style.position = 'absolute';
      separator.style.left = '66%';
      separator.style.top = '0px';
      separator.style.pointerEvents = 'none';
      // جعل الحاوية نسبية للفاصل وتعطيل التحرير المباشر
      input.style.position = 'relative';
      input.contentEditable = 'false';

      //  حاوية نص مربع الادخال
      const textArea = document.createElement('div');
      textArea.style.width = '33%';
      textArea.style.minHeight = '100px';
      textArea.style.padding = '5px';
      textArea.contentEditable = 'true';
      textArea.style.outline = 'none';
      textArea.style.border = 'none';
      textArea.style.background = 'transparent';
      textArea.style.position = 'absolute';
      textArea.style.right = '0';
      textArea.style.top = '0';
      // إدراج الحاوية في البداية
      if (input.firstChild) {
        input.insertBefore(imagesContainer, input.firstChild);
        input.insertBefore(separator, input.firstChild);
        input.insertBefore(textArea, input.firstChild);
      } else {
        input.appendChild(imagesContainer);
        input.appendChild(separator);
        input.appendChild(textArea);
      }
      // ربط أحداث النص بالمنطقة الجديدة
      textArea.addEventListener('input', () => {
        updateInputTextDirectionAndFont(textArea);
      });
      updateInputTextDirectionAndFont(textArea);
    }
    // إضافة الصورة إلى الحاوية
    imagesContainer.appendChild(img);
  }

  catch (error) {
    // في حالة حدوث خطأ، أدرج الصورة في النهاية
    console.error('خطأ في إدراج الصورة:', error);
    input.appendChild(img);
    input.appendChild(document.createElement('br'));
  }

  // التركيز على مربع الإدخال
  input.focus();
}

// إعداد زر تحميل الصورة
function setupImageUpload() {
  const uploadBtn = document.getElementById('uploadImageBtn');
  const imageInput = document.getElementById('imageInput');

  // دعم اختيار صور متعددة
  imageInput.setAttribute('multiple', 'true');

  uploadBtn.addEventListener('click', () => {
    imageInput.click();
  });

  imageInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files);
    for (const file of files) {
      if (file && file.type.startsWith('image/')) {
        // قراءة الصورة الأصلية
        const reader = new FileReader();
        reader.onload = async (e) => {
          const originalDataUrl = e.target.result;
          // ضغط الأصلي
          resizeImageForOriginal(file, async (compressedOriginal) => {
            // ثم تصغيرها للعرض في الملاحظات
            resizeImage(file, async (resizedDataUrl) => {
              await insertImageIntoInput(resizedDataUrl, compressedOriginal);
            });
          });
        };
        reader.readAsDataURL(file);
      }
    }
    // إعادة تعيين input للسماح باختيار نفس الصورة مرة أخرى
    imageInput.value = '';
  });
}

// وظيفة تحديث تنسيق الصور عند تغيير حجم النافذة
function updateImageStyles() {
  const isMobile = window.innerWidth <= 768;
  const images = document.querySelectorAll('#newNoteInput img, #editTextarea img');

  images.forEach(img => {
    img.style.maxWidth = isMobile ? '98%' : '48%';
  });
}

// تسجيل الـ Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(registration => {
        console.log('Service Worker مسجل بنجاح:', registration);
      })
      .catch(error => {
        console.log('فشل في تسجيل Service Worker:', error);
      });
  });
}

// نظام النسخ الاحتياطي التلقائي
let backupReminderInterval = 1 * 60 * 1000; // 1 دقيقة للاختبار (غير إلى 24 * 60 * 60 * 1000 للإنتاج)
let backupSnoozeDays = 1; // عدد الأيام للتأجيل

// وظيفة التحقق من آخر نسخ احتياطي وإظهار التنبيه
function checkBackupReminder() {
  try {
    const lastBackup = safeLocalStorageGet('lastBackupDate', null);
    const snoozedUntil = safeLocalStorageGet('backupSnoozedUntil', null);

    if (!lastBackup) {
      // أول مرة - لا نعرض تنبيه
      return;
    }

    const now = new Date();
    const lastBackupDate = new Date(lastBackup);

    // التحقق من التأجيل
    if (snoozedUntil) {
      const snoozeDate = new Date(snoozedUntil);
      if (now < snoozeDate) {
        // ما زال مؤجل
        return;
      }
    }

    // حساب الفرق بالأيام
    const diffTime = now - lastBackupDate;
    const diffDays = diffTime / (1000 * 60 * 60 * 24);

    if (diffDays >= (backupReminderInterval / (1000 * 60 * 60 * 24))) { // فترة التنبيه (دقيقة واحدة للاختبار)
      showBackupReminder(diffDays);
    }
  } catch (error) {
    console.error('خطأ في التحقق من تذكير النسخ الاحتياطي:', error);
  }
}

// وظيفة عرض تنبيه النسخ الاحتياطي
function showBackupReminder(daysSinceLastBackup) {
  const modal = document.createElement('div');
  modal.id = 'backupReminderModal';
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-content backup-reminder-content">
      <div class="modal-header">
        <h4>🔄 تذكير النسخ الاحتياطي</h4>
        <button onclick="closeBackupReminder()" class="close-btn">✖</button>
      </div>
      <div class="modal-body">
        <p>مرحباً! لم تقم بأخذ نسخة احتياطية منذ ${Math.floor(daysSinceLastBackup)} يوم/أيام.</p>
        <p>يُنصح بأخذ نسخة احتياطية دورية لحفظ ملاحظاتك.</p>
        <div class="backup-actions">
          <button onclick="exportNotes(); closeBackupReminder();" class="backup-now-btn">📤 احتياطي الآن</button>
          <button onclick="snoozeBackupReminder()" class="snooze-btn">⏰ تذكير لاحقاً</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

// وظيفة إغلاق تنبيه النسخ الاحتياطي
function closeBackupReminder() {
  const modal = document.getElementById('backupReminderModal');
  if (modal) {
    modal.remove();
  }
}

// وظيفة تأجيل التذكير لمدة 3 أيام
function snoozeBackupReminder() {
  const snoozeUntil = new Date();
  snoozeUntil.setDate(snoozeUntil.getDate() + backupSnoozeDays);
  safeLocalStorageSet('backupSnoozedUntil', snoozeUntil.toISOString());
  closeBackupReminder();
  showToast(`تم تأجيل التذكير لمدة ${backupSnoozeDays} أيام ⏰`);
}

// وظيفة تحديث تاريخ آخر نسخ احتياطي
function updateLastBackupDate() {
  const now = new Date().toISOString();
  safeLocalStorageSet('lastBackupDate', now);
  // إزالة التأجيل عند أخذ نسخة احتياطية
  safeLocalStorageRemove('backupSnoozedUntil');
}

// دالة آمنة لحذف من localStorage
function safeLocalStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.warn(`فشل في حذف ${key} من localStorage:`, e);
  }
}

// تعديل دالة التصدير لتحديث تاريخ النسخ الاحتياطي
async function exportNotes() {
  const data = {
    notes: notes,
    tabNames: tabNames
  };

  // 🕒 توليد التاريخ بصيغة YYYY-MM-DD
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateString = `${yyyy}-${mm}-${dd}`;

  // 📁 اسم الملف مع التاريخ
  const filename = `clip-note-pro-${dateString}.json`;

  try {
    // التحقق من دعم File System Access API
    if ('showSaveFilePicker' in window) {
      // استخدام File System Access API لإظهار مربع حوار حفظ الملف
      const options = {
        suggestedName: filename,
        types: [{
          description: 'JSON Files',
          accept: { 'application/json': ['.json'] }
        }]
      };

      const fileHandle = await window.showSaveFilePicker(options);
      const writable = await fileHandle.createWritable();
      await writable.write(JSON.stringify(data, null, 2));
      await writable.close();

      showToast("تم حفظ النسخة الاحتياطية بنجاح ✅");
    } else {
      // الطريقة التقليدية كبديل (للمتصفحات التي لا تدعم File System Access API)
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      showToast("تم التصدير وتحديث تاريخ النسخ الاحتياطي ✅");
    }

    // تحديث تاريخ آخر نسخ احتياطي
    updateLastBackupDate();
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error('خطأ في حفظ الملف:', error);
      showToast("❌ فشل في حفظ النسخة الاحتياطية");
    }
  }
}

// تصدير اللوحة الحالية فقط
async function exportCurrentTab() {
  // التحقق من أننا لسنا في لوحة المحذوفات أو الإعدادات
  if (currentTab === "trash" || currentTab === "settings") {
    showToast("❌ لا يمكن تصدير لوحة المحذوفات أو الإعدادات");
    return;
  }

  // Collect image IDs used in this tab
  const usedImageIds = new Set();
  const tabNotes = notes[currentTab] || [];
  tabNotes.forEach(note => {
    const text = typeof note === 'object' ? note.text : note;
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = text;
    const images = tempDiv.querySelectorAll('img[data-image-id]');
    images.forEach(img => usedImageIds.add(img.dataset.imageId));
  });

  // Fetch used images
  let imagesData = {};
  for (const id of usedImageIds) {
    try {
      const imgData = await getFromIndexedDB('images', id);
      if (imgData) imagesData[id] = imgData;
    } catch (error) {
      console.error('Error fetching image for export:', error);
    }
  }

  const tabData = {
    tabName: tabNames[currentTab],
    tabId: currentTab,
    notes: tabNotes,
    images: imagesData
  };

  // اسم الملف مع اسم اللوحة
  const filename = `clip-note-pro-${tabNames[currentTab].replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;

  try {
    // التحقق من دعم File System Access API
    if ('showSaveFilePicker' in window) {
      // استخدام File System Access API لإظهار مربع حوار حفظ الملف
      const options = {
        suggestedName: filename,
        types: [{
          description: 'JSON Files',
          accept: { 'application/json': ['.json'] }
        }]
      };

      const fileHandle = await window.showSaveFilePicker(options);
      const writable = await fileHandle.createWritable();
      await writable.write(JSON.stringify(tabData, null, 2));
      await writable.close();

      showToast(`تم تصدير لوحة "${tabNames[currentTab]}" بنجاح ✅`);
    } else {
      // الطريقة التقليدية كبديل
      const blob = new Blob([JSON.stringify(tabData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      showToast(`تم تصدير لوحة "${tabNames[currentTab]}" بنجاح ✅`);
    }
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error('خطأ في حفظ الملف:', error);
      showToast("❌ فشل في تصدير اللوحة");
    }
  }
}

// وظيفة العودة لأعلى
function scrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

// وظيفة التحكم في ظهور زر العودة لأعلى
function toggleScrollToTopButton() {
  const button = document.getElementById('scrollToTopBtn');
  if (window.scrollY > 200) { // يظهر عند النزول أكثر من 200px
    button.classList.add('show');
  } else {
    button.classList.remove('show');
  }
}

// 🚀 تشغيل التهيئة عند تحميل الصفحة
document.addEventListener("DOMContentLoaded", async () => {
  try {
    // تهيئة البيانات أولاً
    await initializeData();

    // إضافة ملاحظات تجريبية إذا كانت اللوحة الرئيسية فارغة
    if (!notes["home"] || notes["home"].length === 0) {
      notes["home"] = [
        { text: "هذا نص تجريبي للترجمة", createdAt: new Date().toISOString() },
        { text: "This is a test text for translation", createdAt: new Date().toISOString() }
      ];
      await saveNotesToIndexedDB();
    }

    // تأكد من وجود لوحة المحذوفات دائمًا في البيانات
    if (!tabNames["trash"]) {
      tabNames["trash"] = "المحذوفات";
      notes["trash"] = [];
      await saveNotesToIndexedDB();
      await saveTabNamesToIndexedDB();
    }

    // تأكد من وجود تبويب الرئيسية دائمًا
    if (!tabNames["home"]) {
      tabNames["home"] = "الرئيسية";
      if (!notes["home"]) notes["home"] = [];
      await saveNotesToIndexedDB();
      await saveTabNamesToIndexedDB();
    }

    // تأكد من وجود تبويب الاعدادات قبل المحذوفات
    if (!tabNames["settings"]) {
      tabNames["settings"] = "اعدادات";
      await saveTabNamesToIndexedDB();
    }

    // تطبيق جميع أحجام الخطوط المحفوظة
    try {
      const prefs = safeLocalStorageGet('fontPrefs', {});
      if (prefs.input) document.documentElement.style.setProperty('--input-font-size', prefs.input + 'px');
      if (prefs.note) document.documentElement.style.setProperty('--note-font-size', prefs.note + 'px');
      if (prefs.edit) document.documentElement.style.setProperty('--edit-font-size', prefs.edit + 'px');
      if (prefs.tab) document.documentElement.style.setProperty('--tab-font-size', prefs.tab + 'px');
    } catch {}

    // تطبيق الوضع الليلي المحفوظ
    try {
      const nightMode = safeLocalStorageGet('nightMode', 'false');
      if (nightMode === 'true') {
        document.body.classList.add('night');
      }
    } catch {}

    const firstTabId = renderTabs(); // إنشاء التبويبات واسترجاع أول تبويب
    switchTab(firstTabId);           // تفعيل أول تبويب وعرض ملاحظاته
    setupInputEnterKey();            // تفعيل دعم الضغط على Enter في مربع الإدخال
    setupImageUpload();              // تفعيل تحميل الصور

    // إضافة مستمع لتحديث تنسيق الصور عند تغيير حجم النافذة
    window.addEventListener('resize', updateImageStyles);

    // إضافة مستمع للتحكم في زر العودة لأعلى
    window.addEventListener('scroll', toggleScrollToTopButton);

    // إضافة مستمع لدعم السحب للإغلاق (Back Gesture)
    window.addEventListener('popstate', (e) => {
      if (e.state && e.state.modal) {
        if (e.state.modal === 'edit') closeEditModal();
        else if (e.state.modal === 'image') closeImageModal();
        else if (e.state.modal === 'translate') closeTranslateModal();
      }
    });


    // التحقق من تذكير النسخ الاحتياطي بعد تحميل الصفحة
    setTimeout(checkBackupReminder, 2000); // تأخير 2 ثانية لضمان تحميل كل شيء
  } catch (err) {
    alert('حدث خطأ في جافاسكريبت:\n' + err.message);
    console.error(err);
  }
});


// 🧼 إغلاق القوائم المنبثقة عند الضغط خارجها (منطق موحد)
document.addEventListener("click", function(e) {
  // إذا كان الضغط داخل .menu أو .action-menu أو على زر القائمة
  if (
    e.target.closest('.menu') ||
    e.target.closest('.action-menu') ||
    (e.target.classList && e.target.classList.contains('menu-toggle'))
  ) {
    return;
  }
  // إغلاق جميع القوائم المنبثقة فقط
  document.querySelectorAll(".menu, .action-menu").forEach(m => m.classList.add("hidden"));
  // لا تضع منطق moveMenu هنا، فهو يعالج داخل toggleMoveMenu فقط
});

// متغيرات عامة للترجمة
let currentSourceLang = 'auto';
let currentTargetLang = 'ar';

// وظيفة الترجمة باستخدام Google Translate API
function translateText(providedText = null, htmlText = null) {
  let text;
  imagePlaceholders = []; // إعادة تعيين
  if (htmlText !== null) {
    // ترجمة نص HTML مع الحفاظ على الصور
    let html = htmlText;
    // استبدال الصور بعلامات نائبة
    const imgRegex = /<img[^>]*>/gi;
    html = html.replace(imgRegex, (match) => {
      const placeholder = `IMAGE_PLACEHOLDER_${imagePlaceholders.length}`;
      imagePlaceholders.push(match);
      return placeholder;
    });
    // استخراج النص
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    tempDiv.innerHTML = tempDiv.innerHTML
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<div[^>]*>/gi, '')
      .replace(/<p[^>]*>/gi, '');
    text = tempDiv.textContent || tempDiv.innerText || "";
    text = text.trim();
  } else if (providedText !== null) {
    text = providedText.trim();
  } else {
    const textarea = document.getElementById("editTextarea");
    let html = textarea.innerHTML;

    // استبدال الصور بعلامات نائبة للحفاظ عليها أثناء الترجمة
    const imgRegex = /<img[^>]*>/gi;
    html = html.replace(imgRegex, (match) => {
      const placeholder = `IMAGE_PLACEHOLDER_${imagePlaceholders.length}`;
      imagePlaceholders.push(match);
      return placeholder;
    });

    // استخراج النص العادي مع الحفاظ على الأسطر الجديدة
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    tempDiv.innerHTML = tempDiv.innerHTML
      .replace(/<br\s*\/?>/gi, '\n')  // استبدال <br> بـ \n
      .replace(/<\/div>/gi, '\n')      // استبدال نهاية <div> بـ \n
      .replace(/<\/p>/gi, '\n\n')      // استبدال نهاية <p> بـ \n\n
      .replace(/<div[^>]*>/gi, '')     // إزالة بداية <div>
      .replace(/<p[^>]*>/gi, '');      // إزالة بداية <p>
    text = tempDiv.textContent || tempDiv.innerText || "";
    text = text.trim();
  }

  if (!text) {
    alert("لا يوجد نص للترجمة");
    return;
  }

  // كشف اللغة الأساسية (بسيط)
  const isArabic = /[\u0600-\u06FF]/.test(text);
  currentSourceLang = isArabic ? 'ar' : 'en';
  currentTargetLang = isArabic ? 'en' : 'ar';

  // عرض النص الأصلي أولاً (بدون صور)
  const originalEl = document.getElementById("originalText");
  let displayText;
  if (htmlText !== null) {
    displayText = htmlText;
  } else {
    // عرض النص الأصلي من نافذة التحرير
    const textarea = document.getElementById("editTextarea");
    displayText = textarea.innerHTML;
  }
  // إزالة الصور من العرض في نافذة الترجمة
  displayText = displayText.replace(/<img[^>]*>/gi, '');
  originalEl.innerHTML = displayText;
  updateInputTextDirectionAndFont(originalEl);
  document.getElementById("translatedText").innerHTML = '';

  // إضافة event listeners للصور في النص الأصلي
  setTimeout(() => {
    const images = originalEl.querySelectorAll('img');
    images.forEach(img => {
      img.addEventListener('click', (e) => {
        e.stopPropagation();
        showImageModal(img.src);
      });
    });
  }, 0);

  // تعيين اللغات في القوائم المنسدلة
  document.getElementById("sourceLangSelect").value = currentSourceLang;
  document.getElementById("targetLangSelect").value = currentTargetLang;

  // فتح نافذة الترجمة
  // حفظ موضع التمرير قبل فتح النافذة
  modalScrollY = window.scrollY;
  document.body.style.top = -modalScrollY + 'px';

  // إضافة حالة للسجل لدعم السحب للإغلاق
  history.pushState({modal: 'translate'}, '', '');

  document.getElementById("translateModal").classList.remove("hidden");
  // إضافة قفل التمرير للجسم عند فتح نافذة الترجمة
  document.body.classList.add("modal-open");

  // دعم السحب للإغلاق على الجوال
  const translateModal = document.getElementById("translateModal");
  let startX = 0;
  translateModal.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
  });
  translateModal.addEventListener('touchend', (e) => {
    const endX = e.changedTouches[0].clientX;
    const diffX = endX - startX;
    if (diffX > 100) {
      closeTranslateModal();
    }
  });

  // إعداد مستمعي الأحداث للترجمة الفورية
  setupTranslationListeners();

  // بدء الترجمة الأولية
  performTranslation(text, currentSourceLang, currentTargetLang).catch(error => {
    console.error('خطأ في الترجمة الأولية:', error);
  });
}

// وظيفة ترجمة ملاحظة من القائمة
function translateNote(index) {
  translatingNoteIndex = index;
  let text;

  // إذا كان نافذة التحرير مفتوحة ونحن نترجم نفس الملاحظة، استخدم النص المحرر الحالي
  if (isEditModalOpen && editingIndex === index) {
    const editTextarea = document.getElementById("editTextarea");
    text = editTextarea ? editTextarea.innerHTML : "";
  } else {
    const noteItem = notes[currentTab][index];
    text = (noteItem && typeof noteItem === "object") ? (noteItem.text || "") : noteItem;
  }

  translateText(null, text); // تمرير النص الأصلي للترجمة مع الحفاظ على الصور
}

// وظيفة تنفيذ الترجمة
function performTranslation(text, sourceLang, targetLang, placeholders = imagePlaceholders) {
  return new Promise((resolve, reject) => {
    const apiUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;

    fetch(apiUrl)
      .then(response => {
        if (!response.ok) {
          throw new Error('فشل في الاتصال بخدمة الترجمة');
        }
        return response.json();
      })
      .then(data => {
        let translatedText = '';
        if (data && data[0]) {
          // جمع جميع الأجزاء المترجمة للنصوص الطويلة
          for (let i = 0; i < data[0].length; i++) {
            if (data[0][i] && data[0][i][0]) {
              translatedText += data[0][i][0];
            }
          }
        }

        // استعادة الصور في النص المترجم
        let finalTranslatedText = translatedText;
        if (placeholders.length > 0) {
          finalTranslatedText = translatedText.replace(/IMAGE_PLACEHOLDER_(\d+)/g, (match, index) => {
            return placeholders[parseInt(index)] || match;
          });
        }

        // إزالة الصور من العرض في نافذة الترجمة
        finalTranslatedText = finalTranslatedText.replace(/<img[^>]*>/gi, '');

        // تحديث النص المترجم مع الصور
        const translatedElement = document.getElementById("translatedText");
        if (translatedElement) {
          translatedElement.innerHTML = finalTranslatedText;
          updateInputTextDirectionAndFont(translatedElement);

          // إضافة event listeners للصور في النص المترجم
          setTimeout(() => {
            const images = translatedElement.querySelectorAll('img');
            images.forEach(img => {
              img.addEventListener('click', (e) => {
                e.stopPropagation();
                showImageModal(img.src);
              });
            });
          }, 0);
        }

        resolve(translatedText);
      })
      .catch(error => {
        console.error('خطأ في الترجمة:', error);
        // عرض رسالة خطأ في حالة فشل الترجمة
        const translatedElement = document.getElementById("translatedText");
        if (translatedElement) {
          translatedElement.value = "خطأ: لا يمكن الترجمة بدون إتصال أنترنت.";
          translatedElement.style.direction = 'rtl';
        }
        reject(error);
      });
  });
}

// وظيفة تبديل اللغات
function swapLanguages() {
  const originalEl = document.getElementById("originalText");
  const translatedEl = document.getElementById("translatedText");
  const originalHTML = originalEl.innerHTML;
  const translatedHTML = translatedEl.innerHTML;
  if (!originalEl.innerText.trim()) return;

  // تبديل اللغات والنصوص
  const tempLang = currentSourceLang;
  currentSourceLang = currentTargetLang;
  currentTargetLang = tempLang;

  // تبديل النصوص في الحقول
  originalEl.innerHTML = translatedHTML;
  translatedEl.innerHTML = originalHTML;

  // تحديث اتجاه النص وتنسيق الخط حسب المحتوى الجديد
  updateInputTextDirectionAndFont(originalEl);
  updateInputTextDirectionAndFont(translatedEl);

  // تحديث القوائم المنسدلة
  document.getElementById("sourceLangSelect").value = currentSourceLang;
  document.getElementById("targetLangSelect").value = currentTargetLang;
}

// إغلاق نافذة الترجمة
function closeTranslateModal() {
  document.getElementById("translateModal").classList.add("hidden");
  // إزالة قفل التمرير من الجسم
  document.body.classList.remove("modal-open");
  document.body.style.top = '';
  window.scrollTo(0, modalScrollY);
  modalScrollY = 0;
  // إعادة تعيين فهرس الملاحظة المترجمة
  translatingNoteIndex = null;
}

// نسخ النص الأصلي
function copyOriginalText() {
  const text = document.getElementById("originalText");
  if (text) {
    const content = text.innerText || text.textContent || '';
    navigator.clipboard.writeText(content).then(() => {
      showToast("تم نسخ النص الأصلي ✅");
    }).catch(err => {
      console.error('فشل في نسخ النص:', err);
      // محاولة بديلة باستخدام document.execCommand
      try {
        const textArea = document.createElement('textarea');
        textArea.value = content;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showToast("تم نسخ النص الأصلي ✅");
      } catch (fallbackErr) {
        console.error('فشل في النسخ البديل:', fallbackErr);
        showToast("❌ فشل في نسخ النص");
      }
    });
  } else {
    showToast("❌ لم يتم العثور على النص الأصلي");
  }
}

// نسخ النص المترجم
function copyTranslatedText() {
  const text = document.getElementById("translatedText");
  if (text) {
    const content = text.innerText || text.textContent || '';
    navigator.clipboard.writeText(content).then(() => {
      showToast("تم نسخ الترجمة ✅");
    }).catch(err => {
      console.error('فشل في نسخ النص:', err);
      // محاولة بديلة باستخدام document.execCommand
      try {
        const textArea = document.createElement('textarea');
        textArea.value = content;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showToast("تم نسخ الترجمة ✅");
      } catch (fallbackErr) {
        console.error('فشل في النسخ البديل:', fallbackErr);
        showToast("❌ فشل في نسخ النص");
      }
    });
  } else {
    showToast("❌ لم يتم العثور على النص المترجم");
  }
}

// متغير للتحكم في الترجمة الفورية
let translationTimeout;

// متغير لتتبع الملاحظات التي تحتوي على صور لتحديث تموضعها
let notesWithImages = new Set();

// متغير لتتبع حالة التحرير
let isEditModalOpen = false;

// متغير لحفظ تموضع الصور في نافذة التحرير
let editModalImagePositions = {};

// متغير لتتبع رقم الملاحظة المترجمة من القائمة
let translatingNoteIndex = null;

// متغير لحفظ موضع التمرير عند فتح النوافذ المنبثقة
let modalScrollY = 0;

// متغير لحفظ موضع التمرير عند عرض الصورة
let imageModalScrollY = 0;

// متغير لحفظ علامات الصور أثناء الترجمة
let imagePlaceholders = [];

// وظيفة تنسيق تلقائي للنص العربي والإنجليزي
function autoFormatTextDirection(textarea) {
  if (!textarea) return;

  const text = textarea.innerText || textarea.textContent || '';
  if (!text.trim()) return;

  // كشف اللغة الرئيسية في النص
  const arabicChars = /[\u0600-\u06FF]/g;
  const englishChars = /[a-zA-Z]/g;

  const arabicCount = (text.match(arabicChars) || []).length;
  const englishCount = (text.match(englishChars) || []).length;

  // إذا كان النص يحتوي على كلا اللغتين، استخدم اتجاه مختلط
  if (arabicCount > 0 && englishCount > 0) {
    // تنسيق النص ليكون مختلطاً
    formatMixedText(textarea);
  } else if (arabicCount > englishCount) {
    // النص عربي بشكل أساسي
    textarea.style.direction = 'rtl';
    textarea.style.textAlign = 'right';
  } else if (englishCount > arabicCount) {
    // النص إنجليزي بشكل أساسي
    textarea.style.direction = 'ltr';
    textarea.style.textAlign = 'left';
  } else {
    // النص العربي بشكل افتراضي
    textarea.style.direction = 'rtl';
    textarea.style.textAlign = 'right';
  }
}

// وظيفة تنسيق النص المختلط (عربي وإنجليزي)
function formatMixedText(textarea) {
  // إذا كان النص يحتوي على صور، لا نقم بالتنسيق المعقد للحفاظ على الصور
  const hasImages = textarea.querySelectorAll('img').length > 0;
  if (hasImages) {
    // فقط ضبط اتجاه النص العام
    textarea.style.direction = 'rtl';
    textarea.style.textAlign = 'right';
    return;
  }

  const text = textarea.innerText || textarea.textContent || '';
  if (!text.trim()) return;

  // تقسيم النص إلى كلمات مع الحفاظ على علامات الترقيم
  const words = text.split(/(\s+|[.,!?;:])/);

  // إنشاء محتوى HTML جديد مع تنسيق لكل كلمة
  let formattedHTML = '';

  for (const word of words) {
    if (word.trim() === '' || /^[.,!?;:]$/.test(word)) {
      // المسافات والفراغات وعلامات الترقيم
      formattedHTML += word;
    } else {
      // كشف لغة الكلمة
      const isArabic = /[\u0600-\u06FF]/.test(word);
      const isEnglish = /[a-zA-Z]/.test(word);

      if (isArabic && !isEnglish) {
        // كلمة عربية - استخدم اتجاه RTL
        formattedHTML += `<span style="direction: rtl; unicode-bidi: embed; display: inline;">${word}</span>`;
      } else if (isEnglish && !isArabic) {
        // كلمة إنجليزية - استخدم اتجاه LTR
        formattedHTML += `<span style="direction: ltr; unicode-bidi: embed; display: inline;">${word}</span>`;
      } else {
        // كلمة مختلطة أو رموز أخرى
        formattedHTML += word;
      }
    }
  }

  // الحفاظ على اتجاه النص العام كـ RTL للنصوص العربية
  textarea.style.direction = 'rtl';
  textarea.style.textAlign = 'right';
  textarea.style.unicodeBidi = 'plaintext';

  // تطبيق التنسيق
  const selection = window.getSelection();
  const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  const cursorPosition = range ? getCursorPosition(textarea, range) : null;

  // تطبيق النص المنسق
  textarea.innerHTML = formattedHTML;

  // استعادة موضع المؤشر إذا أمكن
  if (cursorPosition !== null) {
    setTimeout(() => setCursorPosition(textarea, cursorPosition), 10);
  }
}

// وظيفة للحصول على موضع المؤشر في textarea
function getCursorPosition(textarea, range) {
  try {
    const preCaretRange = range.cloneRange();
    preCaretRange.selectNodeContents(textarea);
    preCaretRange.setEnd(range.endContainer, range.endOffset);
    return preCaretRange.toString().length;
  } catch (e) {
    return null;
  }
}

// وظيفة لتعيين موضع المؤشر في textarea
function setCursorPosition(textarea, position) {
  try {
    const range = document.createRange();
    const selection = window.getSelection();

    // العثور على العقدة النصية المناسبة
    let node = textarea.firstChild;
    let remaining = position;

    while (node && remaining > 0) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (remaining <= node.textContent.length) {
          range.setStart(node, remaining);
          range.setEnd(node, remaining);
          break;
        } else {
          remaining -= node.textContent.length;
        }
      }
      node = getNextNode(node);
    }

    if (node) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
  } catch (e) {
    // في حالة الخطأ، ضع المؤشر في نهاية النص
    textarea.focus();
  }
}

// وظيفة مساعدة للحصول على العقدة التالية
function getNextNode(node) {
  if (node.firstChild) {
    return node.firstChild;
  }
  while (node) {
    if (node.nextSibling) {
      return node.nextSibling;
    }
    node = node.parentNode;
  }
  return null;
}

// وظيفة تحديث تموضع الصور في الملاحظات الأصلية
function updateImagePositionsInNotes() {
  try {
    const editTextarea = document.getElementById('editTextarea');
    if (!editTextarea) return;

    const images = editTextarea.querySelectorAll('img');

    // تحديث قائمة الملاحظات التي تحتوي على صور
    notes[currentTab].forEach((note, index) => {
      const noteText = (typeof note === 'object' && note.text) ? note.text : note;
      if (noteText.includes('<img')) {
        notesWithImages.add(`${currentTab}_${index}`);
      }
    });

    // حفظ تموضع الصور في البيانات
    images.forEach((img, imgIndex) => {
      const imgSrc = img.src;
      const imgClass = img.className;

      // البحث عن هذه الصورة في الملاحظات وحفظ تموضعها
      notes[currentTab].forEach((note, noteIndex) => {
        let noteText = (typeof note === 'object' && note.text) ? note.text : note;
        if (noteText.includes(imgSrc)) {
          // حفظ معلومات التموضع مع الصورة
          const noteObj = (typeof note === 'object') ? note : { text: note };
          noteObj.imagePositions = noteObj.imagePositions || {};

          // الحصول على الموضع النسبي للصورة داخل نافذة التحرير
          const textareaRect = editTextarea.getBoundingClientRect();
          const imgRect = img.getBoundingClientRect();

          noteObj.imagePositions[imgSrc] = {
            class: imgClass,
            index: imgIndex,
            position: {
              top: imgRect.top - textareaRect.top,
              left: imgRect.left - textareaRect.left,
              width: imgRect.width,
              height: imgRect.height
            }
          };

          // تحديث النص في الملاحظة
          notes[currentTab][noteIndex] = noteObj;
        }
      });
    });

    console.log('تم تحديث تموضع الصور في الملاحظات');
  } catch (error) {
    console.error('خطأ في تحديث تموضع الصور:', error);
  }
}

// وظيفة حفظ التعديل من نافذة الترجمة
async function saveTranslationEdit() {
  try {
    // الحصول على النص المترجم من نافذة الترجمة
    const translatedEl = document.getElementById("translatedText");
    const translatedText = translatedEl ? translatedEl.innerHTML.trim() : '';

    if (!translatedText) {
      showToast('❌ لا يوجد نص مترجم لحفظه');
      return;
    }

    // التحقق من ما إذا كنا نترجم ملاحظة من القائمة أو من نافذة التحرير
    if (translatingNoteIndex !== null) {
      // حفظ في الملاحظة الأصلية مع الحفاظ على الصور
      const htmlTranslated = translatedText.replace(/\n/g, '<br>');
      const noteItem = notes[currentTab][translatingNoteIndex];
      if (noteItem && typeof noteItem === "object") {
        noteItem.text = htmlTranslated;
        noteItem.lastModified = new Date().toISOString();
      } else {
        notes[currentTab][translatingNoteIndex] = {
          text: htmlTranslated,
          createdAt: new Date().toISOString(),
          lastModified: new Date().toISOString()
        };
      }

      // حفظ في IndexedDB
      await saveNotesToIndexedDB();

      // إعادة تعيين الفهرس
      const savedIndex = translatingNoteIndex;
      translatingNoteIndex = null;

      // إغلاق نافذة الترجمة
      closeTranslateModal();

      // حفظ موضع التمرير الحالي بعد إغلاق النافذة
      const savedScrollY = window.scrollY;

      // منع القفز أثناء تحديث المحتوى
      document.body.style.position = 'fixed';
      document.body.style.top = -savedScrollY + 'px';
      document.body.style.width = '100%';

      // تحديث عرض الملاحظات
      renderNotes();

      // استعادة التمرير
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';

      // تمييز الملاحظة المحررة والتمرير إليها
      requestAnimationFrame(() => {
        const editedNote = document.querySelector(`.note-box[data-index="${savedIndex}"]`);
        if (editedNote) {
          // تمييز الملاحظة المحررة
          editedNote.classList.add('recently-edited');
          editedNote.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => {
            editedNote.classList.remove('recently-edited');
          }, 5000);
        }
      });

      showToast('✅ تم حفظ النص المترجم في الملاحظة');
    } else {
      // حفظ في نافذة التحرير مع الحفاظ على الصور
      const editTextarea = document.getElementById("editTextarea");
      if (editTextarea) {
        // إعادة بناء HTML مع الصور والنص المترجم
        const finalHTML = translatedText.replace(/IMAGE_PLACEHOLDER_(\d+)/g, (match, index) => {
          return imagePlaceholders[parseInt(index)] || match;
        }).replace(/\n/g, '<br>');
        editTextarea.innerHTML = finalHTML;
        // تطبيق التنسيق التلقائي
        autoFormatTextDirection(editTextarea);
      }

      showToast('✅ تم حفظ النص المترجم في نافذة التحرير');
    }

    // إغلاق نافذة الترجمة
    closeTranslateModal();

  } catch (error) {
    console.error('خطأ في حفظ التعديل من نافذة الترجمة:', error);
    showToast('❌ خطأ في حفظ التعديل');
  }
}

// وظيفة تحديث اتجاه النص وتنسيق الخط لمربع الإدخال
function updateInputTextDirectionAndFont(textarea) {
  const text = textarea.value || textarea.innerText || '';
  if (!text.trim()) {
    // إذا كان النص فارغاً، استخدم الاتجاه الافتراضي حسب اللغة المحددة
    if (textarea.id === 'newNoteInput' || textarea.id === 'originalText' || textarea.id === 'translatedText') {
      // للواجهة الرئيسية ونافذة الترجمة، افتراض RTL
      textarea.style.direction = 'rtl';
      textarea.style.textAlign = 'right';
      textarea.style.fontFamily = '"Segoe UI", Tahoma, sans-serif';
    } else {
      const isOriginal = textarea.id === 'originalText';
      const lang = isOriginal ? currentSourceLang : currentTargetLang;
      textarea.style.direction = lang === 'ar' ? 'rtl' : 'ltr';
      textarea.style.textAlign = lang === 'ar' ? 'right' : 'left';
      textarea.style.fontFamily = '"Segoe UI", Tahoma, sans-serif';
    }
    return;
  }

  // كشف اللغة من المحتوى
  const arabicChars = /[\u0600-\u06FF]/g;
  const englishChars = /[a-zA-Z]/g;

  const arabicCount = (text.match(arabicChars) || []).length;
  const englishCount = (text.match(englishChars) || []).length;

  if (arabicCount > englishCount) {
    // النص عربي بشكل أساسي
    textarea.style.direction = 'rtl';
    textarea.style.textAlign = 'right';
    textarea.style.fontFamily = '"Segoe UI", Tahoma, sans-serif';
  } else if (englishCount > arabicCount) {
    // النص إنجليزي بشكل أساسي
    textarea.style.direction = 'ltr';
    textarea.style.textAlign = 'left';
    textarea.style.fontFamily = '"Segoe UI", Tahoma, sans-serif';
  } else {
    // نص مختلط أو غير محدد - استخدم الاتجاه الافتراضي
    if (textarea.id === 'newNoteInput' || textarea.id === 'originalText' || textarea.id === 'translatedText') {
      // للواجهة الرئيسية ونافذة الترجمة، افتراض RTL
      textarea.style.direction = 'rtl';
      textarea.style.textAlign = 'right';
      textarea.style.fontFamily = '"Segoe UI", Tahoma, sans-serif';
    } else {
      const isOriginal = textarea.id === 'originalText';
      const lang = isOriginal ? currentSourceLang : currentTargetLang;
      textarea.style.direction = lang === 'ar' ? 'rtl' : 'ltr';
      textarea.style.textAlign = lang === 'ar' ? 'right' : 'left';
      textarea.style.fontFamily = '"Segoe UI", Tahoma, sans-serif';
    }
  }
}

// وظيفة تحديث اتجاه النص وتنسيق الخط للملاحظات
function updateNoteTextDirectionAndFont(span) {
  const text = span.innerText || '';
  const arabicCount = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const englishCount = (text.match(/[a-zA-Z]/g) || []).length;

  if (arabicCount > englishCount) {
    span.style.setProperty('direction', 'rtl', 'important');
    span.style.setProperty('text-align', 'right', 'important');
  } else {
    span.style.setProperty('direction', 'ltr', 'important');
    span.style.setProperty('text-align', 'left', 'important');
  }
}

// إضافة مستمعي الأحداث للترجمة الفورية
function setupTranslationListeners() {
  const originalText = document.getElementById("originalText");
  const translatedText = document.getElementById("translatedText");
  const sourceLangSelect = document.getElementById("sourceLangSelect");
  const targetLangSelect = document.getElementById("targetLangSelect");





  // منع إضافة أسطر متعددة عند الضغط على Enter في النص المترجم
  translatedText.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      document.execCommand('insertHTML', false, '<br>');
    }
  });

  // مستمع لتغيير لغة المصدر
  sourceLangSelect.addEventListener('change', function() {
    currentSourceLang = this.value;
    updateInputTextDirectionAndFont(originalText);
    // إعادة الترجمة إذا كان هناك نص
    const text = originalText.innerText.trim();
    if (text) {
      clearTimeout(translationTimeout);
      translationTimeout = setTimeout(() => {
        performTranslation(text, currentSourceLang, currentTargetLang)
          .catch(error => {
            console.log('تم إلغاء الترجمة أو حدث خطأ:', error);
          });
      }, 300);
    }
  });

  // مستمع لتغيير لغة الهدف
  targetLangSelect.addEventListener('change', function() {
    currentTargetLang = this.value;
    updateInputTextDirectionAndFont(translatedText);
    // إعادة الترجمة إذا كان هناك نص
    const text = originalText.innerText.trim();
    if (text) {
      clearTimeout(translationTimeout);
      translationTimeout = setTimeout(() => {
        performTranslation(text, currentSourceLang, currentTargetLang)
          .catch(error => {
            console.log('تم إلغاء الترجمة أو حدث خطأ:', error);
          });
      }, 300);
    }
  });

  // ترجمة فورية عند الكتابة في النص الأصلي مع تأخير
  originalText.addEventListener('input', function() {
    // تحديث تنسيق النص عند الكتابة
    updateInputTextDirectionAndFont(this);

    clearTimeout(translationTimeout);
    const html = this.innerHTML.trim();

    if (html) {
      // استخراج النص مع الحفاظ على الصور كعلامات نائبة
      let tempPlaceholders = [];
      const imgRegex = /<img[^>]*>/gi;
      let processedHtml = html.replace(imgRegex, (match) => {
        const placeholder = `IMAGE_PLACEHOLDER_${tempPlaceholders.length}`;
        tempPlaceholders.push(match);
        return placeholder;
      });

      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = processedHtml;
      tempDiv.innerHTML = tempDiv.innerHTML
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/div>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<div[^>]*>/gi, '')
        .replace(/<p[^>]*>/gi, '');
      const text = tempDiv.textContent || tempDiv.innerText || "";

      translationTimeout = setTimeout(() => {
        performTranslation(text, currentSourceLang, currentTargetLang, tempPlaceholders)
          .catch(error => {
            console.log('تم إلغاء الترجمة أو حدث خطأ:', error);
          });
      }, 500); // انتظار 500ms قبل الترجمة
    } else {
      document.getElementById("translatedText").innerHTML = '';
    }
  });

  // ترجمة فورية عند الكتابة في النص المترجم مع تأخير
  translatedText.addEventListener('input', function() {
    // تحديث تنسيق النص عند الكتابة
    updateInputTextDirectionAndFont(this);

    clearTimeout(translationTimeout);
    const html = this.innerHTML.trim();

    if (html) {
      // استخراج النص مع الحفاظ على الصور كعلامات نائبة
      let tempPlaceholders = [];
      const imgRegex = /<img[^>]*>/gi;
      let processedHtml = html.replace(imgRegex, (match) => {
        const placeholder = `IMAGE_PLACEHOLDER_${tempPlaceholders.length}`;
        tempPlaceholders.push(match);
        return placeholder;
      });

      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = processedHtml;
      tempDiv.innerHTML = tempDiv.innerHTML
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/div>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<div[^>]*>/gi, '')
        .replace(/<p[^>]*>/gi, '');
      const text = tempDiv.textContent || tempDiv.innerText || "";

      translationTimeout = setTimeout(() => {
        // تبديل اللغات مؤقتاً للترجمة العكسية
        const tempSource = currentSourceLang;
        const tempTarget = currentTargetLang;
        currentSourceLang = tempTarget;
        currentTargetLang = tempSource;

        performTranslation(text, currentSourceLang, currentTargetLang, tempPlaceholders)
          .then(() => {
            // إعادة اللغات الأصلية
            currentSourceLang = tempSource;
            currentTargetLang = tempTarget;
          })
          .catch(error => {
            // إعادة اللغات الأصلية في حالة الخطأ
            currentSourceLang = tempSource;
            currentTargetLang = tempTarget;
            console.log('تم إلغاء الترجمة أو حدث خطأ:', error);
          });
      }, 500); // انتظار 500ms قبل الترجمة
    } else {
      document.getElementById("originalText").innerHTML = '';
    }
  });
}

// وظيفة جعل الصور قابلة للسحب والإفلات مع تحسينات (معطلة)
function makeImagesDraggable() {
  // تم تعطيل هذه الوظيفة - الصور لم تعد قابلة للسحب والإفلات
  return;
  const editTextarea = document.getElementById("editTextarea");
  if (!editTextarea) return;

  // إضافة مؤشر للصور لتحسين تجربة السحب والتموضع الحر
  editTextarea.style.position = 'relative';

  const images = editTextarea.querySelectorAll('img');

  images.forEach(img => {
    // إزالة المستمعين السابقين لتجنب التكرار
    img.removeEventListener('mousedown', handleMouseDown);
    img.removeEventListener('dragstart', handleDragStart);
    img.removeEventListener('dragend', handleDragEnd);
    img.removeEventListener('touchstart', handleTouchStart);
    img.removeEventListener('touchmove', handleTouchMove);
    img.removeEventListener('touchend', handleTouchEnd);

    img.draggable = true;
    img.style.cursor = 'move';

    let isDragging = false;
    let startX, startY, initialX, initialY;

    // دعم السحب بالماوس للديسكتوب
    function handleMouseDown(e) {
      isDragging = false;
      startX = e.clientX;
      startY = e.clientY;
      initialX = img.offsetLeft;
      initialY = img.offsetTop;

      function handleMouseMove(e) {
        if (Math.abs(e.clientX - startX) > 5 || Math.abs(e.clientY - startY) > 5) {
          isDragging = true;
          img.style.position = 'fixed';
          img.style.left = e.clientX - 25 + 'px';
          img.style.top = e.clientY - 25 + 'px';
          img.style.zIndex = '1000';
          img.style.pointerEvents = 'none';
          img.style.transform = 'rotate(2deg)';
        }
      }

      function handleMouseUp(e) {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);

        if (isDragging) {
          img.style.position = '';
          img.style.left = '';
          img.style.top = '';
          img.style.zIndex = '';
          img.style.pointerEvents = '';
          img.style.transform = '';

          // محاولة إدراج الصورة في المكان الجديد مع تحسين التموضع
          try {
            let range;
            if (document.caretRangeFromPoint) {
              range = document.caretRangeFromPoint(e.clientX, e.clientY);
            } else if (document.caretPositionFromPoint) {
              const pos = document.caretPositionFromPoint(e.clientX, e.clientY);
              range = pos.range || pos;
            }

            if (range && typeof range.insertNode === 'function') {
              // إزالة الصورة من مكانها الأصلي
              if (img.parentNode) {
                img.parentNode.removeChild(img);
              }

              // تحديد نوع التموضع بناءً على موضع الإفلات - مبسط
              const textareaRect = editTextarea.getBoundingClientRect();
              const dropX = e.clientX - textareaRect.left;
              const textareaWidth = textareaRect.width;

              // تموضع بسيط: صورة على اليمين أو النص مضمن
              if (dropX > textareaWidth * 0.5) {
                img.className = 'float-right';
              } else {
                img.className = 'inline';
              }

              range.insertNode(img);

              // إضافة مسافة بعد الصورة لتحسين التدفق
              const spaceNode = document.createTextNode(' ');
              range.insertNode(spaceNode);
            } else {
              // إذا لم نتمكن من الحصول على range صالح، أعد إدراج الصورة في نهاية النص
              if (img.parentNode) {
                img.parentNode.removeChild(img);
              }
              img.className = 'inline';
              editTextarea.appendChild(img);
              editTextarea.appendChild(document.createTextNode(' '));
            }
          } catch (error) {
            console.error('خطأ في إدراج الصورة:', error);
            // في حالة الخطأ، أعد إدراج الصورة في نهاية النص
            if (img.parentNode) {
              img.parentNode.removeChild(img);
            }
            img.className = 'inline';
            editTextarea.appendChild(img);
            editTextarea.appendChild(document.createTextNode(' '));
          }
        }
      }

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    function handleDragStart(e) {
      e.dataTransfer.setData('text/html', img.outerHTML);
      e.dataTransfer.effectAllowed = 'move';
      img.style.opacity = '0.7';
    }

    function handleDragEnd(e) {
      img.style.opacity = '1';
    }

    // دعم السحب باللمس للجوال مع تحسينات
    let touchData = null;

    function handleTouchStart(e) {
      touchData = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        element: this,
        placeholder: null
      };

      this.style.opacity = '0.7';

      // إنشاء عنصر نائب مؤقت
      touchData.placeholder = document.createElement('span');
      touchData.placeholder.innerHTML = ' ';
      touchData.placeholder.style.display = 'inline-block';
      touchData.placeholder.style.width = this.offsetWidth + 'px';
      touchData.placeholder.style.height = this.offsetHeight + 'px';

      if (this.nextSibling) {
        this.parentNode.insertBefore(touchData.placeholder, this.nextSibling);
      } else {
        this.parentNode.appendChild(touchData.placeholder);
      }
    }

    function handleTouchMove(e) {
      if (!touchData) return;

      e.preventDefault();
      const touch = e.touches[0];
      const deltaX = touch.clientX - touchData.startX;
      const deltaY = touch.clientY - touchData.startY;

      // ابدأ السحب بعد حركة معينة
      if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
        touchData.element.style.position = 'fixed';
        touchData.element.style.left = touch.clientX - 25 + 'px';
        touchData.element.style.top = touch.clientY - 25 + 'px';
        touchData.element.style.zIndex = '1000';
        touchData.element.style.pointerEvents = 'none';
      }
    }

    function handleTouchEnd(e) {
      if (!touchData) return;

      const touch = e.changedTouches[0];

      // إزالة العنصر النائب
      if (touchData.placeholder && touchData.placeholder.parentNode) {
        touchData.placeholder.parentNode.removeChild(touchData.placeholder);
      }

      // استعادة التنسيق الأصلي
      touchData.element.style.opacity = '1';
      touchData.element.style.position = '';
      touchData.element.style.left = '';
      touchData.element.style.top = '';
      touchData.element.style.zIndex = '';
      touchData.element.style.pointerEvents = '';

      // محاولة إدراج الصورة في المكان الجديد
      try {
        let range;
        if (document.caretRangeFromPoint) {
          range = document.caretRangeFromPoint(touch.clientX, touch.clientY);
        } else if (document.caretPositionFromPoint) {
          const pos = document.caretPositionFromPoint(touch.clientX, touch.clientY);
          range = pos.range || pos;
        }

        if (range && typeof range.insertNode === 'function') {
          // إزالة الصورة من مكانها الأصلي
          if (touchData.element.parentNode) {
            touchData.element.parentNode.removeChild(touchData.element);
          }

          // تحديد نوع التموضع بناءً على موضع الإفلات للجوال - مبسط
          const textareaRect = editTextarea.getBoundingClientRect();
          const dropX = touch.clientX - textareaRect.left;
          const textareaWidth = textareaRect.width;

          // تموضع بسيط: صورة على اليمين أو النص مضمن
          if (dropX > textareaWidth * 0.5) {
            touchData.element.className = 'float-right';
          } else {
            touchData.element.className = 'inline';
          }

          range.insertNode(touchData.element);

          // إضافة مسافة بعد الصورة لتحسين التدفق
          const spaceNode = document.createTextNode(' ');
          range.insertNode(spaceNode);
        } else {
          // إذا لم نتمكن من الحصول على range صالح، أعد إدراج الصورة في نهاية النص
          if (touchData.element.parentNode) {
            touchData.element.parentNode.removeChild(touchData.element);
          }
          touchData.element.className = 'inline';
          editTextarea.appendChild(touchData.element);
          editTextarea.appendChild(document.createTextNode(' '));
        }
      } catch (error) {
        console.error('خطأ في إدراج الصورة:', error);
        // في حالة الخطأ، أعد إدراج الصورة في نهاية النص
        if (touchData.element.parentNode) {
          touchData.element.parentNode.removeChild(touchData.element);
        }
        editTextarea.appendChild(touchData.element);
      }

      touchData = null;
    }

    img.addEventListener('mousedown', handleMouseDown);
    img.addEventListener('dragstart', handleDragStart);
    img.addEventListener('dragend', handleDragEnd);
    img.addEventListener('touchstart', handleTouchStart, { passive: false });
    img.addEventListener('touchmove', handleTouchMove, { passive: false });
    img.addEventListener('touchend', handleTouchEnd);
  });

  // دعم السحب بالماوس للديسكتوب مع تحسينات
  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function handleDrop(e) {
    e.preventDefault();
    try {
      const draggedHTML = e.dataTransfer.getData('text/html');
      if (draggedHTML && draggedHTML.includes('<img')) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = draggedHTML;
        const draggedImg = tempDiv.firstChild;

        // إزالة الصورة المسحوبة من مكانها الأصلي
        const originalImg = editTextarea.querySelector(`img[src="${draggedImg.src}"]`);
        if (originalImg && originalImg !== draggedImg) {
          originalImg.remove();
        }

        // تحديد نوع التموضع بناءً على موضع الإفلات للديسكتوب - مبسط
        const textareaRect = editTextarea.getBoundingClientRect();
        const dropX = e.clientX - textareaRect.left;
        const textareaWidth = textareaRect.width;

        // تموضع بسيط: صورة على اليمين أو النص مضمن
        if (dropX > textareaWidth * 0.5) {
          draggedImg.className = 'float-right';
        } else {
          draggedImg.className = 'inline';
        }

        // إدراج الصورة في المكان الجديد
        let range;
        if (document.caretRangeFromPoint) {
          range = document.caretRangeFromPoint(e.clientX, e.clientY);
        } else if (document.caretPositionFromPoint) {
          const pos = document.caretPositionFromPoint(e.clientX, e.clientY);
          range = pos.range || pos;
        }

        if (range && typeof range.insertNode === 'function') {
          range.insertNode(draggedImg);
          // إضافة مسافة بعد الصورة لتحسين التدفق
          const spaceNode = document.createTextNode(' ');
          range.insertNode(spaceNode);
        } else {
          editTextarea.appendChild(draggedImg);
          editTextarea.appendChild(document.createTextNode(' '));
        }
      }
    } catch (error) {
      console.error('خطأ في إفلات الصورة:', error);
    }
  }

  // إزالة المستمعين السابقين
  editTextarea.removeEventListener('dragover', handleDragOver);
  editTextarea.removeEventListener('drop', handleDrop);

  editTextarea.addEventListener('dragover', handleDragOver);
  editTextarea.addEventListener('drop', handleDrop);
}


// ⎋ إغلاق نافذة التحرير عند الضغط على زر ESC
document.addEventListener("keydown", function(e) {
  if (e.key === "Escape") {
    closeEditModal();
    closeTabOrderModal();
  }
});

// متغيرات لترتيب التبويبات
let tabOrder = [];

// دالة فتح نافذة ترتيب التبويبات
function openTabOrderModal() {
  // إنشاء النافذة إذا لم تكن موجودة
  let modal = document.getElementById('tabOrderModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'tabOrderModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h4>🔀 ترتيب لوحات</h4>
          <button onclick="closeTabOrderModal()" class="close-btn">✖</button>
        </div>
        <div class="modal-body">
          <div id="tabOrderList" class="tab-order-list"></div>
        </div>
        <div class="modal-footer">
          <button onclick="saveTabOrder()" class="save-btn">💾 حفظ الترتيب</button>
          <button onclick="closeTabOrderModal()" class="cancel-btn">إلغاء</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // تحميل الترتيب الحالي
  loadTabOrder();

  // عرض النافذة
  modal.classList.remove('hidden');
}

// دالة إغلاق نافذة ترتيب التبويبات
function closeTabOrderModal() {
  const modal = document.getElementById('tabOrderModal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

// دالة تحميل ترتيب التبويبات
function loadTabOrder() {
  // الحصول على الترتيب المحفوظ أو الافتراضي
  const savedOrder = safeLocalStorageGet('tabOrder', null);
  if (savedOrder && Array.isArray(savedOrder)) {
    // استخدام الترتيب المحفوظ، مع إضافة التبويبات الجديدة
    const savedNormal = savedOrder.filter(id => tabNames[id] && id !== 'settings' && id !== 'trash' && id !== 'home');
    // Get all normal tabs not in saved order
    const allNormal = Object.keys(tabNames).filter(id => id !== 'settings' && id !== 'trash' && id !== 'home');
    const missing = allNormal.filter(id => !savedNormal.includes(id));
    tabOrder = ['home', ...savedNormal, ...missing];
  } else {
    // الترتيب الافتراضي: الرئيسية أولاً ثم باقي التبويبات مرتبة أبجدياً
    const normalTabs = Object.keys(tabNames).filter(id => id !== 'settings' && id !== 'trash' && id !== 'home');
    normalTabs.sort();
    tabOrder = ['home', ...normalTabs];
  }

  renderTabOrderList();
}

// دالة عرض قائمة التبويبات القابلة للترتيب
function renderTabOrderList() {
  const listContainer = document.getElementById('tabOrderList');
  if (!listContainer) return;

  listContainer.innerHTML = '';

  tabOrder.forEach((tabId, index) => {
    if (tabNames[tabId] && tabId !== 'settings' && tabId !== 'trash') {
      const tabItem = document.createElement('div');
      tabItem.className = 'tab-order-item';
      tabItem.draggable = true;
      tabItem.dataset.tabId = tabId;
      tabItem.innerHTML = `
        <button class="move-up-btn" onclick="moveTabUp('${tabId}')">▲</button>
        <span class="tab-name">${tabNames[tabId]}</span>
        <button class="move-down-btn" onclick="moveTabDown('${tabId}')">▼</button>
        <span class="tab-position">${index + 1}</span>
      `;

      listContainer.appendChild(tabItem);
    }
  });
}

// متغيات لإدارة السحب والإفلات
let draggedElement = null;
let placeholder = null;
let touchStartY = 0;
let touchStartX = 0;

// دوال السحب والإفلات للديسكتوب
function handleDragStart(e) {
  draggedElement = e.target;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/html', e.target.outerHTML);
  e.target.classList.add('dragging');
}

function handleDragEnd(e) {
  e.target.classList.remove('dragging');
  if (placeholder) {
    placeholder.remove();
    placeholder = null;
  }
  draggedElement = null;
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';

  const target = e.target.closest('.tab-order-item');
  if (!target || target === draggedElement) return;

  const rect = target.getBoundingClientRect();
  const midpoint = rect.top + rect.height / 2;

  // إزالة placeholder القديم إذا وجد
  if (placeholder) {
    placeholder.remove();
  }

  // إنشاء placeholder جديد
  placeholder = document.createElement('div');
  placeholder.className = 'tab-order-placeholder';
  placeholder.style.height = '4px';
  placeholder.style.background = '#007bff';
  placeholder.style.borderRadius = '2px';
  placeholder.style.margin = '2px 0';
  placeholder.style.transition = 'all 0.2s ease';

  // تحديد الموقع بناءً على النقطة الوسطى
  if (e.clientY < midpoint) {
    // فوق العنصر المستهدف
    target.parentNode.insertBefore(placeholder, target);
  } else {
    // تحت العنصر المستهدف
    target.parentNode.insertBefore(placeholder, target.nextSibling);
  }
}

function handleDrop(e) {
  e.preventDefault();

  if (!draggedElement || !placeholder) return;

  const draggedTabId = draggedElement.dataset.tabId;
  const placeholderIndex = Array.from(placeholder.parentNode.children).indexOf(placeholder);

  // إزالة العنصر المسحوب من موقعه القديم
  const oldIndex = tabOrder.indexOf(draggedTabId);
  if (oldIndex > -1) {
    tabOrder.splice(oldIndex, 1);
  }

  // إدراج العنصر في الموقع الجديد (قبل أو بعد العنصر المستهدف)
  tabOrder.splice(placeholderIndex, 0, draggedTabId);

  // إعادة عرض القائمة
  renderTabOrderList();
}

// دوال السحب والإفلات للجوال (لمس)
function handleTouchStart(e) {
  const touch = e.touches[0];
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
  draggedElement = e.target.closest('.tab-order-item');

  if (draggedElement) {
    draggedElement.classList.add('dragging');
  }
}

function handleTouchMove(e) {
  if (!draggedElement) return;

  e.preventDefault();

  const touch = e.touches[0];
  const deltaX = Math.abs(touch.clientX - touchStartX);
  const deltaY = Math.abs(touch.clientY - touchStartY);

  // ابدأ السحب بعد حركة معينة
  if (deltaY > 10 || deltaX > 10) {
    draggedElement.style.position = 'fixed';
    draggedElement.style.left = touch.clientX - 50 + 'px';
    draggedElement.style.top = touch.clientY - 20 + 'px';
    draggedElement.style.zIndex = '1000';
    draggedElement.style.opacity = '0.8';
  }
}

function handleTouchEnd(e) {
  if (!draggedElement) return;

  const touch = e.changedTouches[0];
  draggedElement.style.position = '';
  draggedElement.style.left = '';
  draggedElement.style.top = '';
  draggedElement.style.zIndex = '';
  draggedElement.style.opacity = '';

  // العثور على العنصر المستهدف
  const targetElement = document.elementFromPoint(touch.clientX, touch.clientY);
  const targetItem = targetElement ? targetElement.closest('.tab-order-item') : null;

  if (targetItem && targetItem !== draggedElement) {
    const draggedTabId = draggedElement.dataset.tabId;
    const targetTabId = targetItem.dataset.tabId;

    // تبديل المواقع
    const draggedIndex = tabOrder.indexOf(draggedTabId);
    const targetIndex = tabOrder.indexOf(targetTabId);

    if (draggedIndex > -1 && targetIndex > -1) {
      [tabOrder[draggedIndex], tabOrder[targetIndex]] = [tabOrder[targetIndex], tabOrder[draggedIndex]];
      renderTabOrderList();
    }
  }

  draggedElement.classList.remove('dragging');
  draggedElement = null;
}

// دوال تحريك التبويبات لأعلى ولأسفل
function moveTabUp(tabId) {
  const currentIndex = tabOrder.indexOf(tabId);
  if (currentIndex > 0) {
    // تبديل مع العنصر السابق
    [tabOrder[currentIndex], tabOrder[currentIndex - 1]] = [tabOrder[currentIndex - 1], tabOrder[currentIndex]];
    renderTabOrderList();
  }
}

function moveTabDown(tabId) {
  const currentIndex = tabOrder.indexOf(tabId);
  if (currentIndex < tabOrder.length - 1) {
    // تبديل مع العنصر التالي
    [tabOrder[currentIndex], tabOrder[currentIndex + 1]] = [tabOrder[currentIndex + 1], tabOrder[currentIndex]];
    renderTabOrderList();
  }
}

// دالة حفظ ترتيب التبويبات
function saveTabOrder() {
  // حفظ الترتيب في localStorage
  safeLocalStorageSet('tabOrder', tabOrder);

  // تحديث عرض التبويبات
  renderTabs();

  // إغلاق النافذة
  closeTabOrderModal();

  showToast('✅ تم حفظ ترتيب االلوحات');
}
