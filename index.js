const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { oyunuBaslat, kombinasyonGecerliMi, kazandiMi } = require('./gameLogic');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
});

// odaAdi -> { oyuncular: [{id, isim, el}], durum, oyun, siradaki }
const odalar = {};

function oyuncuSayisiStr(sayi) {
  return sayi === 2 ? '2 Kişilik' : sayi === 3 ? '3 Kişilik' : '4 Kişilik';
}

function odaBilgisiGonder(odaAdi) {
  const oda = odalar[odaAdi];
  if (!oda) return;
  io.to(odaAdi).emit('oda_guncellendi', {
    oyuncular: oda.oyuncular.map(o => ({ id: o.id, isim: o.isim, elSayisi: o.el.length })),
    durum: oda.durum,
    siradaki: oda.siradaki,
    maxOyuncu: oda.maxOyuncu,
  });
}

io.on('connection', (socket) => {
  console.log('Bağlandı:', socket.id);

  // Oda oluştur
  socket.on('oda_olustur', ({ isim, maxOyuncu }) => {
    const odaAdi = Math.random().toString(36).substr(2, 6).toUpperCase();
    odalar[odaAdi] = {
      oyuncular: [{ id: socket.id, isim, el: [] }],
      durum: 'bekleme',
      maxOyuncu: maxOyuncu || 2,
      oyun: null,
      siradaki: null,
    };
    socket.join(odaAdi);
    socket.odaAdi = odaAdi;
    socket.isim = isim;
    socket.emit('oda_olusturuldu', { odaAdi });
    odaBilgisiGonder(odaAdi);
    console.log(`Oda oluşturuldu: ${odaAdi} - ${isim}`);
  });

  // Odaya katıl
  socket.on('odaya_katil', ({ odaAdi, isim }) => {
    const oda = odalar[odaAdi];
    if (!oda) {
      socket.emit('hata', { mesaj: 'Oda bulunamadı!' });
      return;
    }
    if (oda.durum !== 'bekleme') {
      socket.emit('hata', { mesaj: 'Oyun zaten başladı!' });
      return;
    }
    if (oda.oyuncular.length >= oda.maxOyuncu) {
      socket.emit('hata', { mesaj: 'Oda dolu!' });
      return;
    }
    oda.oyuncular.push({ id: socket.id, isim, el: [] });
    socket.join(odaAdi);
    socket.odaAdi = odaAdi;
    socket.isim = isim;
    socket.emit('odaya_katilindi', { odaAdi });
    odaBilgisiGonder(odaAdi);
    console.log(`${isim} odaya katıldı: ${odaAdi}`);

    // Oda doluysa oyunu başlat
    if (oda.oyuncular.length === oda.maxOyuncu) {
      setTimeout(() => oyunuBaslatOda(odaAdi), 1000);
    }
  });

  function oyunuBaslatOda(odaAdi) {
    const oda = odalar[odaAdi];
    if (!oda) return;
    oda.durum = 'oyun';
    const oyunVerisi = oyunuBaslat(oda.oyuncular.length);
    oda.oyun = oyunVerisi;
    oda.siradaki = oda.oyuncular[0].id;

    oda.oyuncular.forEach((oyuncu, i) => {
      oyuncu.el = oyunVerisi.eller[i];
    });

    // Her oyuncuya kendi elini gönder
    oda.oyuncular.forEach((oyuncu) => {
      io.to(oyuncu.id).emit('oyun_basladi', {
        el: oyuncu.el,
        gosterge: oyunVerisi.gosterge,
        jokerSayi: oyunVerisi.jokerSayi,
        jokerRenk: oyunVerisi.jokerRenk,
        desteSayisi: oyunVerisi.deste.length,
        siradaki: oda.siradaki,
        oyuncular: oda.oyuncular.map(o => ({ id: o.id, isim: o.isim, elSayisi: o.el.length })),
      });
    });
    console.log(`Oyun başladı: ${odaAdi}`);
  }

  // Taş çek
  socket.on('tas_cek', () => {
    const oda = odalar[socket.odaAdi];
    if (!oda || oda.siradaki !== socket.id) return;
    if (oda.oyun.deste.length === 0) {
      io.to(socket.odaAdi).emit('hata', { mesaj: 'Deste bitti!' });
      return;
    }
    const oyuncu = oda.oyuncular.find(o => o.id === socket.id);
    const cekilen = oda.oyun.deste.pop();
    oyuncu.el.push(cekilen);
    socket.emit('tas_cekildi', { tas: cekilen, el: oyuncu.el });
    io.to(socket.odaAdi).emit('deste_guncellendi', {
      desteSayisi: oda.oyun.deste.length,
      oyuncular: oda.oyuncular.map(o => ({ id: o.id, isim: o.isim, elSayisi: o.el.length })),
    });
  });

  // Taş at
  socket.on('tas_at', ({ tasId }) => {
    const oda = odalar[socket.odaAdi];
    if (!oda || oda.siradaki !== socket.id) return;
    const oyuncu = oda.oyuncular.find(o => o.id === socket.id);
    const tasIndex = oyuncu.el.findIndex(t => t.id === tasId);
    if (tasIndex === -1) return;
    const [atilanTas] = oyuncu.el.splice(tasIndex, 1);
    oda.oyun.cekilen.push(atilanTas);

    // Sırayı geçir
    const siradakiIndex = oda.oyuncular.findIndex(o => o.id === socket.id);
    oda.siradaki = oda.oyuncular[(siradakiIndex + 1) % oda.oyuncular.length].id;

    io.to(socket.odaAdi).emit('tas_atildi', {
      atilanTas,
      atilanOyuncu: socket.id,
      siradaki: oda.siradaki,
      oyuncular: oda.oyuncular.map(o => ({ id: o.id, isim: o.isim, elSayisi: o.el.length })),
    });
    socket.emit('el_guncellendi', { el: oyuncu.el });
  });

  // Atılan taşı çek (çöpten çek)
  socket.on('copten_cek', () => {
    const oda = odalar[socket.odaAdi];
    if (!oda || oda.siradaki !== socket.id) return;
    if (oda.oyun.cekilen.length === 0) return;
    const oyuncu = oda.oyuncular.find(o => o.id === socket.id);
    const tas = oda.oyun.cekilen.pop();
    oyuncu.el.push(tas);
    socket.emit('tas_cekildi', { tas, el: oyuncu.el });
    io.to(socket.odaAdi).emit('cop_guncellendi', {
      copSayisi: oda.oyun.cekilen.length,
      sonCop: oda.oyun.cekilen[oda.oyun.cekilen.length - 1] || null,
      oyuncular: oda.oyuncular.map(o => ({ id: o.id, isim: o.isim, elSayisi: o.el.length })),
    });
  });

  // Okey aç (kazanma)
  socket.on('okey_ac', ({ kombinasyonlar }) => {
    const oda = odalar[socket.odaAdi];
    if (!oda || oda.siradaki !== socket.id) return;
    const kazandi = kazandiMi(kombinasyonlar, oda.oyun.jokerSayi, oda.oyun.jokerRenk);
    if (kazandi) {
      oda.durum = 'bitti';
      const oyuncu = oda.oyuncular.find(o => o.id === socket.id);
      io.to(socket.odaAdi).emit('oyun_bitti', {
        kazanan: { id: socket.id, isim: oyuncu.isim },
        kombinasyonlar,
      });
      console.log(`Oyun bitti: ${oyuncu.isim} kazandı - ${socket.odaAdi}`);
    } else {
      socket.emit('hata', { mesaj: 'Kombinasyonlar geçerli değil!' });
    }
  });

  // Tekrar oyna
  socket.on('tekrar_oyna', () => {
    const oda = odalar[socket.odaAdi];
    if (!oda) return;
    oda.durum = 'bekleme';
    oda.oyun = null;
    oda.siradaki = null;
    oda.oyuncular.forEach(o => (o.el = []));
    odaBilgisiGonder(socket.odaAdi);
    // Herkesi hazır bekleme ekranına al
    io.to(socket.odaAdi).emit('tekrar_bekleniyor', {
      oyuncular: oda.oyuncular.map(o => ({ id: o.id, isim: o.isim })),
    });
    if (oda.oyuncular.length === oda.maxOyuncu) {
      setTimeout(() => oyunuBaslatOda(socket.odaAdi), 2000);
    }
  });

  socket.on('disconnect', () => {
    const odaAdi = socket.odaAdi;
    if (!odaAdi || !odalar[odaAdi]) return;
    const oda = odalar[odaAdi];
    oda.oyuncular = oda.oyuncular.filter(o => o.id !== socket.id);
    if (oda.oyuncular.length === 0) {
      delete odalar[odaAdi];
      console.log(`Oda silindi: ${odaAdi}`);
    } else {
      io.to(odaAdi).emit('oyuncu_ayrildi', { isim: socket.isim });
      oda.durum = 'bekleme';
      odaBilgisiGonder(odaAdi);
    }
    console.log('Ayrıldı:', socket.id);
  });
});

server.listen(3001, () => {
  console.log('Sunucu çalışıyor: http://localhost:3001');
});
