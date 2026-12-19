// 101 Okey Oyun Mantığı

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
  // 2 joker ekle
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

function jokerBelirle(taslar) {
  // Gösterge taşı: en üstteki taş, joker = ondan bir sonraki sayı (aynı renk)
  const gosterge = taslar[0];
  const jokerSayi = gosterge.sayi === 13 ? 1 : gosterge.sayi + 1;
  const jokerRenk = gosterge.renk;
  return { gosterge, jokerSayi, jokerRenk };
}

function oyunuBaslat(oyuncuSayisi) {
  const tumTaslar = karistir(taslariOlustur());
  const { gosterge, jokerSayi, jokerRenk } = jokerBelirle(tumTaslar.slice(1));

  const eller = [];
  let index = 1; // ilk taş gösterge

  for (let i = 0; i < oyuncuSayisi; i++) {
    const elSayisi = i === 0 ? 15 : 14; // ilk oyuncu 15 taş alır
    eller.push(tumTaslar.slice(index, index + elSayisi));
    index += elSayisi;
  }

  const deste = tumTaslar.slice(index);

  return {
    gosterge,
    jokerSayi,
    jokerRenk,
    eller,
    deste,
    cekilen: [],
  };
}

function tasJokerMi(tas, jokerSayi, jokerRenk) {
  if (tas.joker) return true;
  return tas.sayi === jokerSayi && tas.renk === jokerRenk;
}

// Seriyi kontrol et: aynı renk, ardışık sayılar (en az 3)
function seriyiKontrolEt(taslar, jokerSayi, jokerRenk) {
  if (taslar.length < 3) return false;
  const jokerler = taslar.filter(t => tasJokerMi(t, jokerSayi, jokerRenk));
  const normal = taslar.filter(t => !tasJokerMi(t, jokerSayi, jokerRenk));

  if (normal.length === 0) return false;

  const renk = normal[0].renk;
  if (!normal.every(t => t.renk === renk)) return false;

  const sayilar = normal.map(t => t.sayi).sort((a, b) => a - b);
  let jokerKalan = jokerler.length;

  for (let i = 1; i < sayilar.length; i++) {
    const fark = sayilar[i] - sayilar[i - 1] - 1;
    if (fark < 0) return false; // tekrar eden sayı
    jokerKalan -= fark;
    if (jokerKalan < 0) return false;
  }
  return true;
}

// Grubu kontrol et: farklı renkler, aynı sayı (en az 3)
function grubuKontrolEt(taslar, jokerSayi, jokerRenk) {
  if (taslar.length < 3 || taslar.length > 4) return false;
  const jokerler = taslar.filter(t => tasJokerMi(t, jokerSayi, jokerRenk));
  const normal = taslar.filter(t => !tasJokerMi(t, jokerSayi, jokerRenk));

  if (normal.length === 0) return false;

  const sayi = normal[0].sayi;
  if (!normal.every(t => t.sayi === sayi)) return false;

  const renkler = normal.map(t => t.renk);
  if (new Set(renkler).size !== renkler.length) return false; // tekrar eden renk

  return true;
}

function kombinasyonGecerliMi(kombinasyon, jokerSayi, jokerRenk) {
  return (
    seriyiKontrolEt(kombinasyon, jokerSayi, jokerRenk) ||
    grubuKontrolEt(kombinasyon, jokerSayi, jokerRenk)
  );
}

// Oyuncu kazandı mı kontrolü (tüm taşlar geçerli kombinasyonlarda)
function kazandiMi(kombinasyonlar, jokerSayi, jokerRenk) {
  return kombinasyonlar.every(k => kombinasyonGecerliMi(k, jokerSayi, jokerRenk));
}

module.exports = {
  oyunuBaslat,
  kombinasyonGecerliMi,
  kazandiMi,
  tasJokerMi,
};
