# Genuary 2027 build kit

Source for the /genuary-2027/ pages. Each day = src/days/day-NN/ (art.js, thumb.jpg, optional panel.html + page.js).
Day text, prompt credit, tab, slot and opening time (`opens`, default 12:30 IST) live in src/days.json.

Build and copy into the site:

    cd tools/genuary
    python3 build_genuary.py --live          # writes out/genuary-2027/
    rm -rf ../../genuary-2027 && cp -r out/genuary-2027 ../../genuary-2027

Without --live you get a test build (noindex, no GoatCounter) for Vercel.
Days still on the placeholder stay noindex even in a live build.
