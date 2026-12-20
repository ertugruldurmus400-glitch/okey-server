// 101 Okey - Klasik/Düz Okey Oyun Mantığı

const RENKLER = ['kirmizi', 'mavi', 'sari', 'siyah'];
const SAYILAR = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

function taslariOlustur() {
  const taslar = [];
  let id = 0;
  for (let set = 0; set < 2; set++) {
    for (const renk of RENKLER) {
      for (const sayi of SAYILAR) {
        taslar.push({ id: id++, renk, sayi, joker: false });
      }
    }
  }
  // 2 sahte joker (yıldız taşı)
  taslar.push({ id: id++, renk: 'joker', sayi: 0, joker: true });
  taslar.push({ id: id++, renk: 'joker', sayi: 0, joker: true });
  return taslar;
}

function karistir(dizi) {
  const arr = [...dizi];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function jokerBelirle(gostergeTas) {
  // Göstergeden bir sonraki sayı joker (aynı renk)
  if (gostergeTas.joker) {
    // Gösterge sahte joker ise joker sayısı 0 (sadece sahte jokerler joker)
    return { jokerSayi: 0, jokerRenk: 'joker' };
  }
  const jokerSayi = gostergeTas.sayi === 13 ? 1 : gostergeTas.sayi + 1;
  return { jokerSayi, jokerRenk: gostergeTas.renk };
}

function oyunuBaslat(oyuncuSayisi) {
  const tumTaslar = karistir(taslariOlustur());
  const gosterge = tumTaslar[0];
  const { jokerSayi, jokerRenk } = jokerBelirle(gosterge);

  const eller = [];
  let index = 1;
  for (let i = 0; i < oyuncuSayisi; i++) {
    const elSayisi = i === 0 ? 22 : 21; // ilk oyuncu 22, diğerleri 21
    eller.push(tumTaslar.slice(index, index + elSayisi));
    index += elSayisi;
  }

  const deste = tumTaslar.slice(index);

  return { gosterge, jokerSayi, jokerRenk, eller, deste, cekilen: [] };
}

function tasJokerMi(tas, jokerSayi, jokerRenk) {
  if (tas.joker) return true;
  return tas.sayi === jokerSayi && tas.renk === jokerRenk;
}

function gercekJokerMi(tas) {
  return tas.joker === true;
}

// Per kontrolü: aynı renk, ardışık sayılar, en az 3
function perKontrol(taslar, jokerSayi, jokerRenk) {
  if (taslar.length < 3) return false;
  const jokerler = taslar.filter(t => tasJokerMi(t, jokerSayi, jokerRenk));
  const normal = taslar.filter(t => !tasJokerMi(t, jokerSayi, jokerRenk));
  if (normal.length === 0) return false;
  // Hepsi aynı renk olmalı
  const renk = normal[0].renk;
  if (!normal.every(t => t.renk === renk)) return false;
  const sayilar = normal.map(t => t.sayi).sort((a, b) => a - b);
  // Tekrar eden sayı yok
  if (new Set(sayilar).size !== sayilar.length) return false;
  let jokerKalan = jokerler.length;
  for (let i = 1; i < sayilar.length; i++) {
    const fark = sayilar[i] - sayilar[i - 1] - 1;
    if (fark < 0) return false;
    jokerKalan -= fark;
    if (jokerKalan < 0) return false;
  }
  return true;
}

// Grup kontrolü: aynı sayı, farklı renkler, en az 3, en fazla 4
function grupKontrol(taslar, jokerSayi, jokerRenk) {
  if (taslar.length < 3 || taslar.length > 4) return false;
  const jokerler = taslar.filter(t => tasJokerMi(t, jokerSayi, jokerRenk));
  const normal = taslar.filter(t => !tasJokerMi(t, jokerSayi, jokerRenk));
  if (normal.length === 0) return false;
  const sayi = normal[0].sayi;
  if (!normal.every(t => t.sayi === sayi)) return false;
  const renkler = normal.map(t => t.renk);
  if (new Set(renkler).size !== renkler.length) return false;
  return true;
}

function kombinasyonGecerliMi(kombinasyon, jokerSayi, jokerRenk) {
  return perKontrol(kombinasyon, jokerSayi, jokerRenk) || grupKontrol(kombinasyon, jokerSayi, jokerRenk);
}

// Çift gitme: taş çekmeden (21 taş) veya çektikten sonra (22 taş) tam çiftler
// 21 taş tek sayı olduğundan çift gitme sadece 22 taşla olur (11 çift)
function ciftGitmeMi(el) {
  if (el.length !== 22) return false;
  const sortedEl = [...el].sort((a, b) => {
    if (a.renk !== b.renk) return a.renk.localeCompare(b.renk);
    return a.sayi - b.sayi;
  });
  for (let i = 0; i < 22; i += 2) {
    const t1 = sortedEl[i], t2 = sortedEl[i + 1];
    if (!t2) return false;
    if (t1.renk !== t2.renk || t1.sayi !== t2.sayi) return false;
    if (t1.joker || t2.joker) return false;
  }
  return true;
}

// Normal çıkış: 14 taş geçerli kombinasyonlarda
function normalCikisMi(kombinasyonlar, jokerSayi, jokerRenk) {
  if (!kombinasyonlar || kombinasyonlar.length === 0) return false;
  const toplamTas = kombinasyonlar.reduce((sum, k) => sum + k.length, 0);
  if (toplamTas !== 20) return false; // 21 taş - 1 atılan = 20
  return kombinasyonlar.every(k => kombinasyonGecerliMi(k, jokerSayi, jokerRenk));
}

// Çıkış değerlendirmesi — kazanma türünü ve katlama faktörünü döner
function cikisHesapla(kombinasyonlar, atilanTas, jokerSayi, jokerRenk) {
  const cift = kombinasyonlar === null && atilanTas !== null
    ? false
    : false; // çift gitme ayrı event ile gelecek

  const normal = normalCikisMi(kombinasyonlar, jokerSayi, jokerRenk);
  if (!normal) return null;

  // Okeyle bitme: atılan taş gerçek joker mi?
  const okeyAtildi = atilanTas && gercekJokerMi(atilanTas);
  const katlama = okeyAtildi ? 2 : 1;

  return { tur: 'normal', katlama };
}

function ciftCikisHesapla(el) {
  if (!ciftGitmeMi(el)) return null;
  return { tur: 'cift', katlama: 2 };
}

module.exports = {
  oyunuBaslat,
  kombinasyonGecerliMi,
  normalCikisMi,
  ciftGitmeMi,
  cikisHesapla,
  ciftCikisHesapla,
  tasJokerMi,
  gercekJokerMi,
};
