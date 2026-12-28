# Naplata Parkinga (ANPR mobilna aplikacija)

Mobilna aplikacija izrađena u okviru kolegija **Razvoj mobilnih aplikacija (RMA)** (Quasar + Vue 3 + Capacitor 8 + Supabase).

## 1. Postavljanje baze na Supabaseu

1. Otvori svoj projekt na [supabase.com](https://supabase.com/dashboard).
2. U lijevom izborniku otvori **SQL Editor → New query**, zalijepi sadržaj datoteke `migration/01_naplata_parkinga.sql` i klikni **Run**.
3. U **Authentication → Sign In / Providers → Email** isključi **Confirm email** (kako bi registracija odmah prijavila korisnika).
4. Klikni **Connect** (ili **Project Settings → API**) i kopiraj `Project URL` i javni `anon / publishable` ključ u `.env` datoteku:
   ```env
   VITE_SUPABASE_URL=https://tvoj-projekt.supabase.co
   VITE_SUPABASE_ANON_KEY=tvoj-javni-kljuc
   ```

## 2. Postavljanje uloge administratora (kontrolora) i testni računi

U bazu su dodani testni računi:

| Uloga         | Ime               | E-mail               | Lozinka       | Vozila                                              |
| ------------- | ----------------- | -------------------- | ------------- | --------------------------------------------------- |
| **Admin**     | Admin Kontrolor   | `admin@parking.hr`   | `admin123`    | –                                                   |
| Korisnik      | Martina Antunović | `martina@parking.hr` | `korisnik123` | `RI-452-MA` (VW Golf 8), `RI-819-KL` (Renault Clio) |
| Korisnik      | Ivan Kovačić      | `ivan@parking.hr`    | `korisnik123` | `RI-304-IK` (Škoda Octavia), `RI-771-PP` (Fiat 500) |
| Korisnik      | Ana Horvat        | `ana@parking.hr`     | `korisnik123` | `RI-612-AH` (Toyota Yaris)                          |
| Korisnik      | Marko Babić       | `marko@parking.hr`   | `korisnik123` | `RI-905-MB` (Peugeot 208)                           |
| Korisnik (ZG) | Petra Novak       | `petra@parking.hr`   | `korisnik123` | `ZG-2841-PN` (Mazda CX-30, Zagreb)                  |
| Korisnik (DE) | Lukas Gruber      | `lukas@parking.hr`   | `korisnik123` | `M-LG-2048` (Audi A4, München)                      |

1. U Supabaseu otvori **Table Editor → `profili`** i za račun **Admin Kontrolor** (`admin@parking.hr`) promijeni stupac `uloga` iz `user` u `admin` (ili pokreni `update public.profili set uloga = 'admin' where ime = 'Admin Kontrolor';` u SQL Editoru).
2. Prijavi se kao admin — aplikacija će automatski otvoriti sučelje za terensku kontrolu kamerom, povijest kontrola i upravljanje zonama!

## 3. Pokretanje (preglednik i Android mobitel)

```powershell
# U web pregledniku:
npm.cmd run dev

# Na fizičkom Android mobitelu (USB debugging) ili emulatoru:
npm.cmd run dev:android

# Izrada instalacijske APK datoteke:
npm.cmd run build:android
```

## 4. Automatsko prepoznavanje tablica (ANPR — YOLOv5s + fast-plate-ocr)

Aplikacija je spojena na lokalni FastAPI poslužitelj (`C:\Users\Martina\Desktop\Osnove AI\projekt_reg_oznake\anpr_server.py`) koji koristi najbolji istrenirani model (**YOLOv5s**, mAP@50 = 97,38%, mAP@50-95 = 81,95%) i `fast-plate-ocr`:

```powershell
cd "C:\Users\Martina\Desktop\Osnove AI\projekt_reg_oznake"
.\.venv\Scripts\python.exe anpr_server.py
```

- U web pregledniku aplikacija se automatski spaja na `http://localhost:8000/api/prepoznaj`.
- U Android emulatoru automatski koristi `http://10.0.2.2:8000/api/prepoznaj`.
- Za fizički mobitel adresu možeš promijeniti i testirati direktno u aplikaciji pod **Postavke → Adresa ANPR (AI) servisa** (bez ponovnog builda).
