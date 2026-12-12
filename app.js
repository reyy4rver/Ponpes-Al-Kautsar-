import { auth, db, isFirebaseConfigured } from "./firebase-config.js";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  getIdTokenResult
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

/*
  DATA PONDOK: ubah kontak, alamat, nama, dan link lokasi sesuai pondok sebenarnya.
  Jangan memasukkan data rahasia atau password ke file JavaScript.
*/
const PONDOK = {
  nama: "Pondok Pesantren",
  alamat: "Isi alamat lengkap pondok pesantren, Kudus, Jawa Tengah",
  whatsapp: "+6281200000000",
  email: "info@pondokpesantren.sch.id",
  maps: "https://maps.google.com/?q=Kudus+Jawa+Tengah"
};

const DEMO_ARTICLES = [
  {
    id: "demo-1",
    title: "Membiasakan Adab dalam Kehidupan Sehari-hari",
    category: "Pendidikan",
    excerpt: "Adab menjadi bagian penting dalam perjalanan menuntut ilmu. Santri belajar menghormati guru, menjaga kebersihan, dan saling menghargai.",
    content: "Menuntut ilmu bukan hanya tentang menguasai pelajaran, tetapi juga membentuk sikap dan perilaku. Di lingkungan pesantren, pembiasaan adab dilakukan dalam kegiatan sehari-hari.\n\nSantri dibimbing untuk menghormati guru, menjaga kebersihan lingkungan, disiplin mengikuti kegiatan, serta saling membantu. Kebiasaan sederhana tersebut diharapkan tumbuh menjadi karakter yang dibawa ketika kembali ke tengah masyarakat.\n\nIlmu dan adab berjalan beriringan. Dengan akhlak yang baik, ilmu diharapkan menjadi manfaat bagi diri sendiri dan orang lain.",
    createdAt: new Date("2026-11-20T08:00:00"),
    published: true
  },
  {
    id: "demo-2",
    title: "Semangat Mengaji dan Menjaga Al-Qur’an",
    category: "Kegiatan Santri",
    excerpt: "Kegiatan mengaji menjadi rutinitas untuk memperbaiki bacaan, menambah hafalan, dan mendekatkan diri kepada Allah SWT.",
    content: "Al-Qur’an adalah pedoman hidup bagi umat Islam. Karena itu, kegiatan membaca dan mempelajarinya menjadi bagian penting dari pendidikan di pesantren.\n\nMelalui tahsin, tahfidz, dan murajaah, santri berlatih secara bertahap sesuai kemampuan masing-masing. Pendampingan ustaz dan ustazah membantu santri memperbaiki bacaan serta menjaga semangat belajar.\n\nSemoga setiap ayat yang dipelajari menjadi cahaya dalam kehidupan dan mendorong santri untuk mengamalkan nilai-nilai Al-Qur’an.",
    createdAt: new Date("2026-11-14T08:00:00"),
    published: true
  },
  {
    id: "demo-3",
    title: "Kebersamaan Menjaga Kebersihan Lingkungan Pondok",
    category: "Kebersamaan",
    excerpt: "Lingkungan yang bersih dan nyaman mendukung kegiatan belajar. Kebersihan juga melatih tanggung jawab bersama.",
    content: "Menjaga kebersihan merupakan tanggung jawab setiap penghuni pondok. Kegiatan piket dan kerja bakti menjadi salah satu sarana untuk melatih kedisiplinan, kepedulian, dan kerja sama.\n\nSetiap santri mengambil bagian sesuai tugas yang telah disepakati. Dengan kebiasaan ini, lingkungan belajar diharapkan selalu rapi, sehat, dan nyaman.\n\nKebersihan bukan hanya kegiatan sesaat, melainkan kebiasaan baik yang perlu dijaga setiap hari.",
    createdAt: new Date("2026-11-07T08:00:00"),
    published: true
  }
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let articleCache = [];
let registrationCache = [];
let toastTimer = null;
let signedInUser = null;

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function setMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function setBusy(button, busy, busyText = "Memproses…") {
  if (!button) return;
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.textContent = busyText;
  } else {
    button.disabled = false;
    if (button.dataset.originalText) button.textContent = button.dataset.originalText;
    delete button.dataset.originalText;
  }
}

function safeDate(value) {
  if (!value) return new Date();
  if (typeof value.toDate === "function") return value.toDate();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(safeDate(value));
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function normalizePhone(value) {
  const trimmed = String(value || "").trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return `${hasPlus ? "+" : ""}${digits}`;
}

function showModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function hideModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  if (!$$(".modal-backdrop.open").length) document.body.style.overflow = "";
}

function configurePondokText() {
  document.title = `${PONDOK.nama} | Mencetak Generasi Berilmu dan Berakhlak`;
  const textTargets = {
    "#contactAddress": PONDOK.alamat,
    "#contactPhone": PONDOK.whatsapp,
    "#contactEmail": PONDOK.email,
    "#registrationWaText": PONDOK.whatsapp
  };
  Object.entries(textTargets).forEach(([selector, value]) => {
    const element = $(selector);
    if (element) element.textContent = value;
  });
  const mapLink = $("#mapLink");
  if (mapLink) mapLink.href = PONDOK.maps;
  const regWa = $("#registrationWaText");
  if (regWa) {
    regWa.textContent = PONDOK.whatsapp;
    const waLink = $("#registrationWaLink");
    if (waLink) waLink.href = `https://wa.me/${PONDOK.whatsapp.replace(/\D/g, "")}`;
  }
  $("#currentYear").textContent = new Date().getFullYear();
}

function renderArticles(articles, note = "Informasi kegiatan Pondok Pesantren") {
  const grid = $("#articleGrid");
  if (!grid) return;
  articleCache = [...articles].sort((a, b) => safeDate(b.createdAt) - safeDate(a.createdAt));
  $("#articleSourceNote").textContent = note;
  if (!articleCache.length) {
    grid.innerHTML = '<div class="empty-card">Belum ada artikel yang dipublikasikan. Silakan kunjungi kembali nanti.</div>';
    return;
  }
  grid.innerHTML = articleCache.slice(0, 6).map(article => {
    const image = typeof article.imageUrl === "string" && /^https:\/\//i.test(article.imageUrl)
      ? `<img src="${escapeHtml(article.imageUrl)}" alt="Ilustrasi ${escapeHtml(article.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`
      : "";
    return `<article class="article-card">
      <div class="article-image">${image}<span class="image-fallback">۞</span></div>
      <div class="article-body">
        <div class="article-meta"><span>${escapeHtml(article.category || "Kegiatan")}</span><span>${formatDate(article.createdAt)}</span></div>
        <h3>${escapeHtml(article.title)}</h3>
        <p>${escapeHtml(article.excerpt || "")}</p>
        <button class="article-read" type="button" data-read-article="${escapeHtml(article.id)}">Baca selengkapnya <span>→</span></button>
      </div>
    </article>`;
  }).join("");
}

async function loadPublicArticles() {
  if (!isFirebaseConfigured) {
    renderArticles(DEMO_ARTICLES, "Contoh tampilan artikel — hubungkan Firebase untuk konten online");
    return;
  }
  try {
    const q = query(collection(db, "articles"), where("published", "==", true));
    const snapshot = await getDocs(q);
    const published = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    renderArticles(published, "Artikel dan kegiatan terbaru dari pengurus pondok");
  } catch (error) {
    console.error("Gagal memuat artikel:", error);
    renderArticles([], "Artikel belum dapat dimuat");
    showToast("Artikel belum dapat dimuat. Periksa konfigurasi Firebase dan Firestore Rules.");
  }
}

function openArticle(articleId) {
  const article = articleCache.find(item => item.id === articleId);
  if (!article) return;
  $("#articleModalMeta").textContent = `${article.category || "Kegiatan"}  •  ${formatDate(article.createdAt)}`;
  $("#articleModalTitle").textContent = article.title || "Artikel Pondok";
  $("#articleModalExcerpt").textContent = article.excerpt || "";
  $("#articleModalContent").textContent = article.content || article.excerpt || "Belum ada isi artikel.";
  showModal("articleModal");
}

function configureRegistrationForm() {
  const form = $("#registrationForm");
  const submit = $("#registrationSubmit");
  const message = $("#registrationMessage");
  const dateInput = $("input[name='tanggalLahir']", form);
  if (dateInput) dateInput.max = new Date().toISOString().slice(0, 10);
  if (!isFirebaseConfigured) {
    submit.disabled = true;
    submit.textContent = "Hubungkan Firebase untuk mengaktifkan pendaftaran";
    setMessage(message, "Formulir belum aktif. Admin pondok perlu mengisi konfigurasi Firebase dan menerbitkan Firestore Rules.", true);
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!isFirebaseConfigured) {
      setMessage(message, "Pendaftaran online belum aktif karena konfigurasi Firebase belum diisi.", true);
      return;
    }
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form).entries());
    const normalizedWhatsapp = normalizePhone(data.whatsapp);
    if (!/^\+?[0-9]{10,16}$/.test(normalizedWhatsapp)) {
      setMessage(message, "Nomor WhatsApp harus berisi 10–16 digit angka. Periksa kembali nomor orang tua/wali.", true);
      return;
    }
    if (new Date(data.tanggalLahir) > new Date()) {
      setMessage(message, "Tanggal lahir tidak boleh berada di masa depan.", true);
      return;
    }
    const payload = {
      nama: data.nama.trim(),
      tempatLahir: data.tempatLahir.trim(),
      tanggalLahir: data.tanggalLahir,
      jenisKelamin: data.jenisKelamin,
      alamat: data.alamat.trim(),
      wali: data.wali.trim(),
      whatsapp: normalizedWhatsapp,
      program: data.program,
      createdAt: serverTimestamp()
    };
    setBusy(submit, true, "Mengirim pendaftaran…");
    setMessage(message, "");
    try {
      await addDoc(collection(db, "registrations"), payload);
      form.reset();
      setMessage(message, "Alhamdulillah, pendaftaran berhasil dikirim. Pengurus pondok akan menghubungi nomor WhatsApp orang tua/wali.");
      showToast("Pendaftaran berhasil dikirim.");
    } catch (error) {
      console.error("Gagal mengirim pendaftaran:", error);
      setMessage(message, "Pendaftaran belum berhasil disimpan. Periksa koneksi internet atau hubungi pengurus pondok.", true);
    } finally {
      setBusy(submit, false);
    }
  });
}

function friendlyAuthError(error) {
  const messages = {
    "auth/invalid-credential": "Email atau password salah.",
    "auth/user-not-found": "Akun admin tidak ditemukan.",
    "auth/wrong-password": "Email atau password salah.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi beberapa saat.",
    "auth/network-request-failed": "Koneksi internet bermasalah.",
    "auth/invalid-email": "Format email tidak valid."
  };
  return messages[error?.code] || "Tidak dapat memproses permintaan. Periksa akun dan konfigurasi Firebase.";
}

function resetArticleEditor() {
  const form = $("#articleEditorForm");
  form.reset();
  form.elements.articleId.value = "";
  form.elements.published.checked = true;
  $("#articleSaveBtn").textContent = "Simpan Artikel";
  $("#articleCancelEdit").hidden = true;
  setMessage($("#articleEditorMessage"), "");
}

function renderAdminArticles(articles) {
  const list = $("#adminArticleList");
  $("#adminArticleCount").textContent = `${articles.length} artikel`;
  if (!articles.length) {
    list.innerHTML = '<div class="empty-card">Belum ada artikel. Gunakan formulir di atas untuk menambahkan artikel.</div>';
    return;
  }
  list.innerHTML = articles.map(article => `<div class="admin-record">
    <div><strong>${escapeHtml(article.title || "Tanpa judul")}</strong><small>${escapeHtml(article.category || "Umum")} · ${article.published ? "Dipublikasikan" : "Draft"} · ${formatDate(article.createdAt)}</small></div>
    <div class="record-actions"><button type="button" data-edit-article="${escapeHtml(article.id)}">Edit</button><button class="delete" type="button" data-delete-article="${escapeHtml(article.id)}">Hapus</button></div>
  </div>`).join("");
}

async function loadAdminArticles() {
  const q = query(collection(db, "articles"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  const articles = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  articleCache = articles;
  renderAdminArticles(articles);
}

function editArticle(articleId) {
  const article = articleCache.find(item => item.id === articleId);
  if (!article) return;
  const form = $("#articleEditorForm");
  form.elements.articleId.value = article.id;
  form.elements.title.value = article.title || "";
  form.elements.category.value = article.category || "";
  form.elements.excerpt.value = article.excerpt || "";
  form.elements.content.value = article.content || "";
  form.elements.imageUrl.value = article.imageUrl || "";
  form.elements.published.checked = article.published === true;
  $("#articleSaveBtn").textContent = "Perbarui Artikel";
  $("#articleCancelEdit").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function saveArticle(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form).entries());
  const imageUrl = String(data.imageUrl || "").trim();
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) {
    setMessage($("#articleEditorMessage"), "URL gambar harus menggunakan https://", true);
    return;
  }
  const payload = {
    title: data.title.trim(),
    category: data.category.trim(),
    excerpt: data.excerpt.trim(),
    content: data.content.trim(),
    imageUrl,
    published: form.elements.published.checked,
    updatedAt: serverTimestamp()
  };
  const id = form.elements.articleId.value;
  const button = $("#articleSaveBtn");
  setBusy(button, true, "Menyimpan…");
  setMessage($("#articleEditorMessage"), "");
  try {
    if (id) {
      await updateDoc(doc(db, "articles", id), payload);
      showToast("Artikel berhasil diperbarui.");
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, "articles"), payload);
      showToast("Artikel berhasil ditambahkan.");
    }
    resetArticleEditor();
    await loadAdminArticles();
    await loadPublicArticles();
  } catch (error) {
    console.error("Gagal menyimpan artikel:", error);
    setMessage($("#articleEditorMessage"), "Artikel gagal disimpan. Pastikan akun admin memiliki hak akses.", true);
  } finally {
    setBusy(button, false);
  }
}

async function deleteArticle(articleId) {
  const article = articleCache.find(item => item.id === articleId);
  if (!article || !window.confirm(`Hapus artikel “${article.title}”? Tindakan ini tidak dapat dibatalkan.`)) return;
  try {
    await deleteDoc(doc(db, "articles", articleId));
    showToast("Artikel berhasil dihapus.");
    await loadAdminArticles();
    await loadPublicArticles();
  } catch (error) {
    console.error(error);
    showToast("Artikel gagal dihapus. Periksa hak akses admin.");
  }
}

function renderRegistrations() {
  const body = $("#registrationsTableBody");
  $("#adminRegistrationCount").textContent = `${registrationCache.length} pendaftar`;
  if (!registrationCache.length) {
    body.innerHTML = '<tr><td colspan="5">Belum ada data pendaftaran.</td></tr>';
    return;
  }
  const statusOptions = ["Baru", "Ditinjau", "Dihubungi", "Diterima", "Tidak dilanjutkan"];
  body.innerHTML = registrationCache.map(item => `<tr>
    <td><b>${escapeHtml(item.nama)}</b><small>${escapeHtml(item.tempatLahir || "")}, ${escapeHtml(item.tanggalLahir || "")}</small><small>${escapeHtml(item.jenisKelamin || "")}</small><small>${escapeHtml(item.alamat || "")}</small></td>
    <td><b>${escapeHtml(item.wali || "")}</b><small>${escapeHtml(item.whatsapp || "")}</small></td>
    <td>${escapeHtml(item.program || "")}</td>
    <td><select data-registration-status="${escapeHtml(item.id)}" aria-label="Status pendaftaran">${statusOptions.map(status => `<option value="${status}" ${((item.status || "Baru") === status) ? "selected" : ""}>${status}</option>`).join("")}</select></td>
    <td><button type="button" data-delete-registration="${escapeHtml(item.id)}">Hapus</button></td>
  </tr>`).join("");
}

async function loadRegistrations() {
  const q = query(collection(db, "registrations"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  registrationCache = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  renderRegistrations();
}

async function updateRegistrationStatus(id, status) {
  const allowed = ["Baru", "Ditinjau", "Dihubungi", "Diterima", "Tidak dilanjutkan"];
  if (!allowed.includes(status)) return;
  try {
    await updateDoc(doc(db, "registrations", id), { status, statusUpdatedAt: serverTimestamp() });
    const record = registrationCache.find(item => item.id === id);
    if (record) record.status = status;
    showToast("Status pendaftaran diperbarui.");
  } catch (error) {
    console.error(error);
    showToast("Status gagal diperbarui.");
    await loadRegistrations();
  }
}

async function deleteRegistration(id) {
  const record = registrationCache.find(item => item.id === id);
  if (!record || !window.confirm(`Hapus data pendaftaran ${record.nama}? Pastikan data ini memang tidak diperlukan lagi.`)) return;
  try {
    await deleteDoc(doc(db, "registrations", id));
    registrationCache = registrationCache.filter(item => item.id !== id);
    renderRegistrations();
    showToast("Data pendaftaran dihapus.");
  } catch (error) {
    console.error(error);
    showToast("Data gagal dihapus.");
  }
}

function csvCell(value) {
  let text = String(value ?? "").replace(/[\r\n]+/g, " ");
  // Cegah CSV/Excel formula injection pada nilai yang diawali operator formula.
  if (/^[\s]*[=+@\-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function exportRegistrations() {
  if (!registrationCache.length) {
    showToast("Belum ada data untuk diekspor.");
    return;
  }
  const headers = ["Nama", "Tempat Lahir", "Tanggal Lahir", "Jenis Kelamin", "Alamat", "Orang Tua/Wali", "WhatsApp", "Program", "Status", "Tanggal Daftar"];
  const rows = registrationCache.map(item => [
    item.nama, item.tempatLahir, item.tanggalLahir, item.jenisKelamin, item.alamat,
    item.wali, item.whatsapp, item.program, item.status || "Baru", formatDate(item.createdAt)
  ]);
  const csv = "\uFEFF" + [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `data-pendaftar-pondok-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("File CSV berhasil disiapkan.");
}

async function enterAdminDashboard(user) {
  signedInUser = user;
  const tokenResult = await getIdTokenResult(user, true);
  if (tokenResult.claims.admin !== true) {
    await signOut(auth);
    signedInUser = null;
    setMessage($("#adminLoginMessage"), "Akun ini belum memiliki hak admin. Minta pengelola sistem memberi custom claim admin.", true);
    return;
  }
  $("#adminLoginView").hidden = true;
  $("#adminDashboard").hidden = false;
  $("#adminIdentity").textContent = user.email || "Admin terverifikasi";
  await Promise.all([loadAdminArticles(), loadRegistrations()]);
  showToast("Berhasil masuk sebagai admin.");
}

function configureAdmin() {
  const adminModal = $("#adminModal");
  $("#openAdminBtn").addEventListener("click", () => {
    if (!isFirebaseConfigured) {
      showModal("adminModal");
      setMessage($("#adminLoginMessage"), "Firebase belum dikonfigurasi. Isi file firebase-config.js terlebih dahulu.", true);
      return;
    }
    showModal("adminModal");
    if (auth.currentUser) enterAdminDashboard(auth.currentUser).catch(error => {
      console.error(error);
      setMessage($("#adminLoginMessage"), "Tidak dapat membuka panel admin. Periksa konfigurasi.", true);
    });
  });

  $("#adminLoginForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $("#adminLoginSubmit");
    const values = Object.fromEntries(new FormData(form).entries());
    setBusy(button, true, "Memeriksa akun…");
    setMessage($("#adminLoginMessage"), "");
    try {
      const credential = await signInWithEmailAndPassword(auth, values.email.trim(), values.password);
      await enterAdminDashboard(credential.user);
    } catch (error) {
      console.error("Login admin gagal:", error);
      setMessage($("#adminLoginMessage"), friendlyAuthError(error), true);
    } finally {
      setBusy(button, false);
    }
  });

  $("#adminLogoutBtn").addEventListener("click", async () => {
    try {
      await signOut(auth);
      signedInUser = null;
      $("#adminLoginView").hidden = false;
      $("#adminDashboard").hidden = true;
      $("#adminLoginForm").reset();
      hideModal("adminModal");
      showToast("Anda telah keluar dari panel admin.");
    } catch (error) {
      showToast("Gagal keluar. Coba kembali.");
    }
  });

  $("#articleEditorForm").addEventListener("submit", saveArticle);
  $("#articleCancelEdit").addEventListener("click", resetArticleEditor);
  $("#articleSaveBtn").addEventListener("keydown", event => {
    if (event.key === "Escape") resetArticleEditor();
  });
  $("#adminArticleList").addEventListener("click", event => {
    const editButton = event.target.closest("[data-edit-article]");
    const deleteButton = event.target.closest("[data-delete-article]");
    if (editButton) editArticle(editButton.dataset.editArticle);
    if (deleteButton) deleteArticle(deleteButton.dataset.deleteArticle);
  });
  $("#registrationsTableBody").addEventListener("change", event => {
    const select = event.target.closest("[data-registration-status]");
    if (select) updateRegistrationStatus(select.dataset.registrationStatus, select.value);
  });
  $("#registrationsTableBody").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-registration]");
    if (button) deleteRegistration(button.dataset.deleteRegistration);
  });
  $("#exportRegistrationsBtn").addEventListener("click", exportRegistrations);

  $$("[data-admin-tab]").forEach(button => button.addEventListener("click", () => {
    $$("[data-admin-tab]").forEach(tab => tab.classList.toggle("active", tab === button));
    const showArticles = button.dataset.adminTab === "articles";
    $("#adminArticlesPanel").hidden = !showArticles;
    $("#adminRegistrationsPanel").hidden = showArticles;
  }));

  onAuthStateChanged(auth, async user => {
    signedInUser = user;
    if (!user && adminModal.classList.contains("open")) {
      $("#adminDashboard").hidden = true;
      $("#adminLoginView").hidden = false;
    }
  });
}

function configureInteractions() {
  $("#menuToggle").addEventListener("click", () => {
    const nav = $("#mainNav");
    const open = nav.classList.toggle("open");
    $("#menuToggle").setAttribute("aria-expanded", String(open));
    $("#menuToggle").textContent = open ? "×" : "☰";
  });
  $$("#mainNav a").forEach(link => link.addEventListener("click", () => {
    $("#mainNav").classList.remove("open");
    $("#menuToggle").setAttribute("aria-expanded", "false");
    $("#menuToggle").textContent = "☰";
  }));
  $("#articleGrid").addEventListener("click", event => {
    const button = event.target.closest("[data-read-article]");
    if (button) openArticle(button.dataset.readArticle);
  });
  $$('[data-close]').forEach(button => button.addEventListener("click", () => hideModal(button.dataset.close)));
  $$(".modal-backdrop").forEach(backdrop => backdrop.addEventListener("click", event => {
    if (event.target === backdrop) hideModal(backdrop.id);
  }));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") $$(".modal-backdrop.open").forEach(modal => hideModal(modal.id));
  });
}

function initializeAppUI() {
  configurePondokText();
  configureInteractions();
  configureRegistrationForm();
  if (isFirebaseConfigured) configureAdmin();
  else {
    $("#openAdminBtn").addEventListener("click", () => showModal("adminModal"));
    // Form admin tetap menampilkan penjelasan konfigurasi, bukan menerima login palsu.
    $("#adminLoginForm").addEventListener("submit", event => {
      event.preventDefault();
      setMessage($("#adminLoginMessage"), "Isi konfigurasi Firebase terlebih dahulu.", true);
    });
  }
  loadPublicArticles();
}

initializeAppUI();
