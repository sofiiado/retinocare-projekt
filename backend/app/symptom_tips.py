DISCLAIMER = ("Porada ma charakter ogólny i nie zastępuje konsultacji lekarskiej. "
              "W nagłej sytuacji zagrożenia życia dzwoń pod numer 112.")

SYMPTOM_TIPS = {
    "Sucha skóra": {
        "tip": "Stosuj emolienty (kremy nawilżające bez zapachu) kilka razy dziennie, zwłaszcza po kąpieli. "
               "Myj się krótko, w letniej wodzie, łagodnym środkiem myjącym. Unikaj peelingów i kosmetyków z alkoholem.",
        "warning": "Skóra pęka i krwawi, pojawia się sączenie, żółte strupy lub zaczerwienienie z bólem "
                   "(możliwe zakażenie).",
    },
    "Suche usta": {
        "tip": "Nakładaj balsam lub maść do ust (np. z lanoliną albo wazeliną) wiele razy dziennie, także na noc. "
               "Nie oblizuj ust i nie zrywaj skórek. Pij dużo wody.",
        "warning": "Usta są mocno obrzęknięte, pęknięcia ropieją albo nie goją się mimo pielęgnacji.",
    },
    "Pękające kąciki ust": {
        "tip": "Smaruj kąciki ust maścią ochronną (np. wazeliną) kilka razy dziennie i unikaj ich oblizywania.",
        "warning": "Pęknięcia nie goją się po 1-2 tygodniach, bolą, ropieją lub się powiększają "
                   "(możliwe zakażenie grzybicze lub bakteryjne).",
    },
    "Suche oczy": {
        "tip": "Używaj nawilżających kropli do oczu („sztuczne łzy”), najlepiej bez konserwantów. "
               "Jeśli soczewki kontaktowe przeszkadzają, noś okulary. Rób przerwy od ekranu.",
        "warning": "Pojawia się ból oka, światłowstręt, ropna wydzielina albo nagłe pogorszenie widzenia.",
    },
    "Podrażnienie oczu": {
        "tip": "Nie pocieraj oczu. Stosuj krople nawilżające i chroń oczy przed wiatrem i dymem.",
        "warning": "Oko jest bardzo zaczerwienione i bolesne, pojawia się ropna wydzielina lub zaburzenia widzenia.",
    },
    "Krwawienia z nosa": {
        "tip": "Nawilżaj śluzówkę nosa (sól fizjologiczna, maść z wazeliną), w ogrzewanym pomieszczeniu używaj "
               "nawilżacza powietrza. Przy krwawieniu pochyl głowę do przodu i uciskaj skrzydełka nosa przez 10 minut.",
        "warning": "Krwawienie trwa dłużej niż 20 minut mimo ucisku, jest bardzo obfite albo często nawraca.",
        "urgent": "Krwawienie bardzo obfite lub z osłabieniem i zawrotami głowy - wezwij pomoc (112).",
    },
    "Swędzenie skóry": {
        "tip": "Regularnie stosuj emolienty, unikaj gorących kąpieli i drapania. Noś przewiewne, bawełniane ubrania.",
        "warning": "Pojawia się wysypka, pokrzywka (bąble) albo swędzenie jest bardzo silne.",
        "urgent": "Obrzęk twarzy, ust lub języka albo trudności w oddychaniu - natychmiast dzwoń pod 112 "
                  "(możliwa reakcja alergiczna).",
    },
    "Zaczerwienienie skóry": {
        "tip": "Stosuj łagodną pielęgnację i krem z filtrem. W czasie leczenia unikaj depilacji woskiem, "
               "peelingów i zabiegów kosmetycznych (laser, dermabrazja).",
        "warning": "Zaczerwienienie szybko się rozszerza, jest bolesne albo towarzyszy mu gorączka.",
        "urgent": "Rozległa wysypka z pęcherzami, łuszczeniem skóry lub owrzodzeniami w jamie ustnej - to może być "
                  "rzadka, ciężka reakcja skórna: przerwij przyjmowanie leku i pilnie zgłoś się do lekarza lub na SOR.",
    },
    "Nadwrażliwość na słońce": {
        "tip": "Codziennie stosuj krem z filtrem SPF 50 i ponawiaj go co 2-3 godziny na słońcu. "
               "Unikaj solarium i ostrego słońca w godzinach 10-16, noś kapelusz i okulary przeciwsłoneczne.",
        "warning": "Po krótkiej ekspozycji pojawiają się silne oparzenia lub pęcherze.",
    },
    "Pogorszenie trądziku": {
        "tip": "W pierwszych tygodniach leczenia trądzik może się przejściowo nasilić - to częste i zwykle mija. "
               "Nie wyciskaj zmian, stosuj łagodne środki myjące.",
        "warning": "Pojawiają się bardzo bolesne guzy, zmiany z krwawymi strupami albo gorączka i złe samopoczucie.",
    },
    "Wypadanie włosów": {
        "tip": "Przerzedzenie włosów bywa przejściowe w czasie leczenia. Myj włosy delikatnym szamponem, "
               "unikaj prostownicy i ciasnych fryzur.",
        "warning": "Włosy wypadają bardzo intensywnie albo pojawiają się łyse placki.",
    },
    "Bóle stawów": {
        "tip": "Ogranicz bardzo intensywny wysiłek fizyczny i odpoczywaj. Powiedz lekarzowi o bólu przy najbliższej "
               "wizycie lub w wiadomości.",
        "warning": "Ból jest silny, staw jest obrzęknięty i gorący albo utrudnia codzienne czynności.",
    },
    "Bóle mięśni": {
        "tip": "W czasie leczenia unikaj bardzo intensywnych treningów. Pij dużo wody i odpoczywaj.",
        "warning": "Ból jest silny lub nie mija po kilku dniach.",
        "urgent": "Silny ból i osłabienie mięśni z ciemnym (brunatnym) moczem - pilnie zgłoś się do lekarza "
                  "(możliwe uszkodzenie mięśni).",
    },
    "Bóle pleców": {
        "tip": "Ogranicz dźwiganie i intensywny wysiłek, dbaj o odpoczynek.",
        "warning": "Ból jest silny, nasila się albo promieniuje do nóg.",
    },
    "Bóle głowy": {
        "tip": "Odpoczywaj, pij wodę, dbaj o sen. Nie przyjmuj nowych leków (zwłaszcza antybiotyków z grupy "
               "tetracyklin) bez porozumienia z lekarzem.",
        "warning": "Ból głowy powtarza się codziennie lub nie ustępuje po zwykłych lekach przeciwbólowych.",
        "urgent": "Silny ból głowy z nudnościami, wymiotami lub zaburzeniami widzenia - przerwij przyjmowanie leku "
                  "i pilnie skontaktuj się z lekarzem (możliwy wzrost ciśnienia wewnątrzczaszkowego).",
    },
    "Zmęczenie": {
        "tip": "Dbaj o regularny sen, nawodnienie i posiłki. Zapisuj, jak długo zmęczenie się utrzymuje.",
        "warning": "Zmęczenie utrzymuje się ponad tydzień, zwłaszcza razem z obniżonym nastrojem lub utratą "
                   "zainteresowań - wypełnij też ankietę samopoczucia.",
    },
    "Gorsze widzenie po zmroku": {
        "tip": "Zachowaj ostrożność przy prowadzeniu samochodu po zmroku. Zgłoś objaw lekarzowi.",
        "warning": "Widzenie wyraźnie się pogarsza także w dzień.",
        "urgent": "Nagłe pogorszenie widzenia - pilnie skontaktuj się z lekarzem.",
    },
    "Dolegliwości żołądkowe": {
        "tip": "Przyjmuj lek w czasie posiłku. Unikaj alkoholu i bardzo tłustych, ciężkostrawnych potraw.",
        "warning": "Dolegliwości nie mijają po kilku dniach, pojawia się biegunka lub utrata apetytu.",
        "urgent": "Silny ból brzucha (zwłaszcza promieniujący do pleców), krew w stolcu, uporczywe wymioty "
                  "lub zażółcenie skóry i oczu - przerwij lek i pilnie zgłoś się do lekarza lub na SOR.",
    },
    "Inny objaw": {
        "tip": "Opisz objaw w notatce: kiedy się zaczął, jak często występuje i co go nasila. Lekarz zobaczy wpis.",
        "warning": "Objaw jest silny, szybko narasta albo bardzo Cię niepokoi - napisz do lekarza.",
        "urgent": "Duszność, obrzęk twarzy, silny ból w klatce piersiowej albo myśli o zrobieniu sobie krzywdy - "
                  "natychmiast dzwoń pod 112 (wsparcie psychiczne całą dobę: 116 123).",
    },
}
