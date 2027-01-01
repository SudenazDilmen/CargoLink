export const rolIcerikleri = {
    isveren: {
        yol: '/yuk-sahipleri',
        ad: 'Yük Sahipleri',
        baslik: 'Yükünüze uygun aracı bulun',
        ozet: 'Rotanızı belirleyin, taşıyıcıları karşılaştırın ve seçtiğiniz şirketlerden fiyat isteyin.',
        giris: 'Yükleme gününde çıkış ilinizde hangi araçların olacağını görün. Seçiminizi yaparken aracın özelliklerini ve diğer yük sahiplerinin deneyimlerini birlikte değerlendirin.',
        faydalar: [
            ['Aramaya çıkış ilinden başlayın', 'Yükleme ve teslim tarihlerini seçin. Başka bir teslimatla o tarihlerde çıkış ilinize gelecek araçlar da sonuçlarda görünür.'],
            ['Aracın kapasitesini kontrol edin', 'Araç türü ve tonaja göre arayın. Fotoğraflardan ve taşıyıcının açıklamasından aracın yükünüze uygunluğunu inceleyin.'],
            ['Diğer işverenlerin puanlarına bakın', 'Yüksek puanlı şirketler önce listelenir. Ortalama puanın yanında kaç işveren değerlendirmesi olduğunu da görebilirsiniz.'],
            ['Her şirketle ayrı görüşün', 'Aynı yük için birden fazla şirketten fiyat isteyin. Her görüşmenin fiyat geçmişini ayrı ayrı inceleyin.'],
        ],
        adimlar: [
            ['Taşıma bilgilerini girin', 'Çıkış ve varış illerini, tarih aralığını, araç türünü ve yükün ağırlığını belirtin.'],
            ['Bir araç seçin', 'Şirketin filosunu inceleyin. İlgilendiğiniz aracın yanındaki “Fiyat sor” seçeneğini açın.'],
            ['Fiyatı netleştirin', 'Talebinizi gönderin. Görüşmeler bölümünde gelen fiyatı kabul edin veya karşı fiyat verin.'],
        ],
        vurgu: ['Yükünüzü fotoğrafla anlatın', 'Paketlerin nasıl istiflendiğini veya yükün şeklini göstermek için fiyat talebinize bir fotoğraf ekleyin. Taşıyıcı fiyat vermeden önce fotoğrafı inceleyebilir.'],
        donus: ['Yola çıkmış araçları da değerlendirin', 'Bugün başka bir ilde bulunan bir tır, yükleme aralığınızda sizin ilinize teslimat yapabilir. Arama sonucunda aracı hangi günden itibaren kullanabileceğinizi görebilirsiniz.'],
        son: ['Teslimattan sonra puan verin', 'Yükünüzü teslim aldığınızı görüşmede onaylayın. Şirkete vereceğiniz 1–5 arasındaki puan, diğer yük sahiplerinin seçim yapmasına yardımcı olur.'],
        sorular: [
            ['Taşıyıcılar profilimi görebilir mi?', 'Hayır. Seçtiğiniz şirket, talebinizde paylaştığınız taşıma bilgilerini ve varsa yük fotoğrafını görür.'],
            ['Yük fotoğrafı zorunlu mu?', 'Hayır. İsterseniz en fazla 3 MB boyutunda bir JPEG, PNG veya WebP fotoğrafı ekleyebilirsiniz.'],
            ['Birden fazla şirketten nasıl fiyat alırım?', 'Arama sonuçlarında her şirket için uygun aracı seçip ayrı bir talep gönderin. Yanıtları Görüşmeler bölümünde bulabilirsiniz.'],
        ],
    },
    tasiyici: {
        yol: '/tasiyicilar',
        ad: 'Taşıyıcılar',
        baslik: 'Filonuzu yük sahiplerine tanıtın',
        ozet: 'Araçlarınızı ekleyin, rotanıza uygun talepleri inceleyin ve taşıma ücretini belirleyin.',
        giris: 'Şirket profiliniz, işverenlerin filonuzu inceleyebildiği vitrininizdir. Her araç için konumu, kapasiteyi ve taşıyabileceğiniz yükleri açıklayın.',
        faydalar: [
            ['Şirketinizi kendi sözlerinizle anlatın', 'Hizmetlerinizi şirket profilinizde tanıtın. İşverenler araçlarınızı ve aldığınız puanları aynı yerde inceleyebilir.'],
            ['Her aracı ayrı gösterin', 'Farklı kasa tiplerini, ekipmanı ve kapasiteyi araç bazında belirtin. Fotoğrafları ait oldukları araca ekleyin.'],
            ['Dönüşte yük alma fırsatını değerlendirin', 'Anlaşmalarınızdaki teslimat yeri ve tarihi, aracınızın bir sonraki yük için nerede listeleneceğini belirler.'],
            ['Yükü görerek fiyat verin', 'Yükün ağırlığını, taşıma koşullarını ve varsa fotoğrafını inceleyin. Fiyatınızı doğrudan ilgili görüşmede paylaşın.'],
        ],
        adimlar: [
            ['Şirket profilinizi oluşturun', 'Taşıyıcı hesabınızda “Şirketim ve filom” bölümüne şirket adınızı ve sunduğunuz hizmetleri yazın.'],
            ['Filonuzu kaydedin', 'Araç sayısını girin. Her aracın plakasını, türünü, tonajını ve bulunduğu ili belirtip fotoğraflarını ekleyin.'],
            ['Gelen talebi yanıtlayın', 'Görüşmeler bölümünde talebin hangi aracınıza geldiğini kontrol edin. Rotayı ve tarihleri inceleyip fiyat gönderin.'],
        ],
        vurgu: ['İşverenlerin sizi seçmesine yardımcı olun', 'Aracınızın yükleme alanını fotoğraflarla gösterin. Soğutma ekipmanı veya özel taşıma koşulları gibi ayrıntıları araç özelliklerine yazın.'],
        donus: ['Teslimat şehrinde yeni bir yük alın', 'Örneğin Bursa’dan İzmir’e taşıma için anlaştığınızda aracınız, teslimat gününden itibaren İzmir çıkışlı uygun aramalarda da görünebilir.'],
        gizlilik: 'İşverenin gönderdiği yük bilgilerini ve varsa fotoğrafını ilgili görüşmede inceleyin. Paylaştığınız fiyatı diğer şirketler göremez.',
        sorular: [
            ['Araç konumunu nereden değiştiririm?', 'Şirketim ve filom bölümünde ilgili aracın bulunduğu ili güncelleyip filoyu kaydedin.'],
            ['Karşı fiyat gelirse ne yapabilirim?', 'Görüşmede son fiyatı kabul edebilir, yeni bir fiyat gönderebilir veya görüşmeyi kapatabilirsiniz.'],
            ['Şirket puanım nasıl oluşur?', 'İşveren teslimatı onayladıktan sonra şirketinizi puanlayabilir. Ortalama puanı yüksek olan şirketler sonuçlarda öncelikli görünür.'],
        ],
    },
};
