# VAK വ്യക്തിത്വ നിർണ്ണയം (PWA)

## അപ്‌ലോഡ്
ഈ ഫോൾഡറിലെ എല്ലാ ഫയലുകളും (icons ഫോൾഡർ സഹിതം) ഒരു **പുതിയ GitHub റിപ്പോയിൽ** (ഉദാ: `vak`) ഇട്ട് Vercel-ൽ Import → Deploy.

## അഡ്മിൻ
- പേര് കോളത്തിൽ കോഡ് ടൈപ്പ് ചെയ്യുക. തുടക്കത്തിൽ `ADMIN786` (വലിയ/ചെറിയ അക്ഷരം പ്രശ്നമല്ല).
- "🔑 അഡ്മിൻ കോഡ് മാറ്റുക" ൽ പുതിയത് (6+ അക്ഷരം) വെക്കുക. ഹാഷ് ആയി ആ ഉപകരണത്തിൽ മാത്രം സൂക്ഷിക്കും.

## Firebase (CV Arabic, IQ/SQ എന്നിവയുടെ അതേ പ്രോജക്റ്റ്)
ഈ ആപ്പ് `/vak/records` ൽ മാത്രം എഴുതുന്നു.
1. Realtime Database → Rules ൽ `FIREBASE-RULES-ALL.json` മുഴുവൻ പേസ്റ്റ് (ഇമെയിൽ cvhakeem313@gmail.com ഇതിൽ ചേർത്തിട്ടുണ്ട്) → Publish. `comps` (CV Arabic), `iq_sq` എന്നിവ അതിലുണ്ട്.
2. Authentication → Email/Password ഓൺ; അഡ്മിൻ ഉപയോക്താവിനെ ഉണ്ടാക്കുക.
3. `config.js` ൽ `API_KEY`, `ADMIN_EMAIL` ചേർക്കുക.
