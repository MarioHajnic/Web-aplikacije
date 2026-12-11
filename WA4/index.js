
import express from 'express';
import fs from 'fs/promises';

const app = express();
const PORT = 3000;

app.use(express.json());


async function procitajZaposlenike() {
    const data = await fs.readFile(
        './data/zaposlenici.json',
        'utf8'
    );

    return JSON.parse(data);
}


app.get('/zaposlenici', async (req, res) => {
    try {
        let zaposlenici = await procitajZaposlenike();

        if (zaposlenici.length === 0) {
            return res.status(404).json({
                message: 'Nema dostupnih zaposlenika.'
            });
        }

        const sortiraj = req.query.sortiraj_po_godinama;
        const pozicija = req.query.pozicija;
        const godineMin = req.query['godine_staža_min'];
        const godineMax = req.query['godine_staža_max'];

        if (
            sortiraj &&
            sortiraj !== 'uzlazno' &&
            sortiraj !== 'silazno'
        ) {
            return res.status(400).json({
                message: 'Sortiranje mora biti uzlazno ili silazno.'
            });
        }

        if (
            pozicija !== undefined &&
            (typeof pozicija !== 'string' || pozicija.trim() === '')
        ) {
            return res.status(400).json({
                message: 'Pozicija mora biti tekst.'
            });
        }

        if (
            godineMin !== undefined &&
            (godineMin === '' || isNaN(godineMin) ||
                Number(godineMin) < 0 ||
                !Number.isInteger(Number(godineMin)))
        ) {
            return res.status(400).json({
                message: 'Minimalne godine staža moraju biti nenegativan cijeli broj.'
            });
        }

        if (
            godineMax !== undefined &&
            (godineMax === '' || isNaN(godineMax) ||
                Number(godineMax) < 0 ||
                !Number.isInteger(Number(godineMax)))
        ) {
            return res.status(400).json({
                message: 'Maksimalne godine staža moraju biti nenegativan cijeli broj.'
            });
        }

        if (
            godineMin !== undefined &&
            godineMax !== undefined &&
            Number(godineMin) > Number(godineMax)
        ) {
            return res.status(400).json({
                message: 'Minimalne godine ne mogu biti veće od maksimalnih.'
            });
        }

        if (pozicija !== undefined) {
            zaposlenici = zaposlenici.filter(
                zaposlenik =>
                    zaposlenik.pozicija.toLowerCase() ===
                    pozicija.toLowerCase()
            );
        }

        if (godineMin !== undefined) {
            zaposlenici = zaposlenici.filter(
                zaposlenik =>
                    zaposlenik['godine_staža'] >= Number(godineMin)
            );
        }

        if (godineMax !== undefined) {
            zaposlenici = zaposlenici.filter(
                zaposlenik =>
                    zaposlenik['godine_staža'] <= Number(godineMax)
            );
        }

        if (sortiraj === 'uzlazno') {
            zaposlenici.sort(
                (a, b) =>
                    a['godine_staža'] - b['godine_staža']
            );
        } else if (sortiraj === 'silazno') {
            zaposlenici.sort(
                (a, b) =>
                    b['godine_staža'] - a['godine_staža']
            );
        }

        if (zaposlenici.length === 0) {
            return res.status(404).json({
                message: 'Nema zaposlenika koji odgovaraju zadanim kriterijima.'
            });
        }

        return res.status(200).json(zaposlenici);

    } catch (error) {
        console.error('Greška prilikom čitanja datoteke:', error);

        return res.status(500).json({
            message: 'Greška prilikom čitanja datoteke.'
        });
    }
});


app.post('/zaposlenici', async (req, res) => {

    if (!req.body || Object.keys(req.body).length === 0) {
        return res.status(400).json({
            message: 'Morate poslati JSON objekt.'
        });
    }

    const { ime, prezime, pozicija } = req.body;
    const godineStaza = req.body['godine_staža'];

    if (
        ime === undefined ||
        prezime === undefined ||
        godineStaza === undefined ||
        pozicija === undefined
    ) {
        return res.status(400).json({
            message: 'Niste poslali sve potrebne podatke.'
        });
    }

    if (
        typeof ime !== 'string' ||
        typeof prezime !== 'string' ||
        typeof pozicija !== 'string'
    ) {
        return res.status(400).json({
            message: 'Ime, prezime i pozicija moraju biti stringovi.'
        });
    }

    if (!ime.trim() || !prezime.trim() || !pozicija.trim()) {
        return res.status(400).json({
            message: 'Ime, prezime i pozicija ne smiju biti prazni.'
        });
    }

    if (
        typeof godineStaza !== 'number' ||
        !Number.isInteger(godineStaza) ||
        godineStaza < 0
    ) {
        return res.status(400).json({
            message: 'Godine staža moraju biti nenegativan cijeli broj.'
        });
    }

    try {
        const zaposlenici = await procitajZaposlenike();

        let noviId = 1;

        if (zaposlenici.length > 0) {
            noviId = zaposlenici[zaposlenici.length - 1].id + 1;
        }

        const noviZaposlenik = {
            id: noviId,
            ime: ime.trim(),
            prezime: prezime.trim(),
            godine_staža: godineStaza,
            pozicija: pozicija.trim()
        };

        zaposlenici.push(noviZaposlenik);

        await fs.writeFile(
            './data/zaposlenici.json',
            JSON.stringify(zaposlenici, null, 2),
            'utf8'
        );

        return res.status(201).json({
            message: 'Zaposlenik je uspješno dodan.',
            zaposlenik: noviZaposlenik
        });

    } catch (error) {
        console.error('Greška prilikom pohrane:', error);

        return res.status(500).json({
            message: 'Greška prilikom pohrane zaposlenika.'
        });
    }
});


app.get('/zaposlenici/:id', async (req, res) => {

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: 'ID mora biti pozitivan cijeli broj.'
        });
    }

    try {
        const zaposlenici = await procitajZaposlenike();

        const zaposlenik = zaposlenici.find(
            z => z.id === id
        );

        if (!zaposlenik) {
            return res.status(404).json({
                message: `Zaposlenik s ID-em ${id} nije pronađen.`
            });
        }

        return res.status(200).json(zaposlenik);

    } catch (error) {
        console.error('Greška prilikom čitanja datoteke:', error);

        return res.status(500).json({
            message: 'Greška prilikom čitanja datoteke.'
        });
    }
});


app.listen(PORT, () => {
    console.log(
        `Poslužitelj je pokrenut na http://localhost:${PORT}`
    );
});
