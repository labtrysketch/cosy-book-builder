/* Cosy Book Builder · Research & Listing — built-in data (no network, no paid anything) */
(function (root) {
  const D = {};

  // Words KDP/Amazon don't want in titles, subtitles, keywords or descriptions (promo / claims / store words).
  D.BANNED = [
    'bestseller', 'best seller', 'best-seller', 'best selling', 'bestselling', 'best-selling', 'free', 'new', 'sale',
    'on sale', 'discount', 'cheap', 'cheapest', 'lowest price', 'guaranteed', 'guarantee', '#1', 'no. 1', 'number one',
    'top rated', 'top-rated', 'award winning', 'award-winning', 'amazon', 'kindle', 'kdp', 'limited time', 'hot deal',
    'coupon', 'buy now', 'ships free', 'cheaper',
  ];

  // Brand / trademark / character terms to keep OUT of titles and backend keywords. Not exhaustive — you stay
  // responsible for checking the USPTO/CIPO trademark databases on anything you use.
  D.TRADEMARKS = [
    'disney', 'hello kitty', 'sanrio', 'kuromi', 'cinnamoroll', 'my melody', 'pompompurin', 'pochacco', 'san-x',
    'rilakkuma', 'sumikko gurashi', 'pokemon', 'pikachu', 'nintendo', 'mario', 'zelda', 'minecraft', 'roblox',
    'harry potter', 'hogwarts', 'marvel', 'spiderman', 'spider-man', 'batman', 'star wars', 'elsa',
    'mickey', 'minnie', 'winnie the pooh', 'peppa pig', 'bluey', 'paw patrol', 'barbie', 'lego', 'squishmallow',
    'squishmallows', 'taylor swift', 'swiftie', 'bts', 'blackpink', 'ghibli', 'totoro', 'studio ghibli',
    'moleskine', 'leuchtturm', 'rhodia', 'hobonichi', 'filofax', 'erin condren', 'happy planner', 'passion planner',
    'five minute journal', 'bullet journal', 'bujo',
    'nike', 'adidas', 'starbucks', 'netflix', 'youtube', 'tiktok', 'instagram', 'etsy', 'canva', 'midjourney',
    'chatgpt', 'google', 'ipad', 'iphone', 'jade summer', 'dr seuss', 'seuss', 'sesame street', 'care bears',
    'moomin', 'animal crossing', 'genshin', 'sonic', 'hello kitty and friends', 'jellycat', 'crayola', 'sharpie', 'copic',
  ];

  D.STOP = ['a', 'an', 'the', 'and', 'or', 'of', 'to', 'for', 'with', 'in', 'on', 'at', 'by', 'from', 'is', 'it', 'my', 'your', '&', '|', '-', '–', '+', 'be', 'as'];

  D.TRIMS = [
    { id: '8x10', label: '8 × 10 in (default)', words: '8x10' },
    { id: '6x9', label: '6 × 9 in (most popular)', words: '6x9' },
    { id: '8.5x11', label: '8.5 × 11 in (large)', words: '8.5x11' },
    { id: '5x8', label: '5 × 8 in', words: '5x8' },
    { id: '5.5x8.5', label: '5.5 × 8.5 in', words: '5.5x8.5' },
    { id: '7x10', label: '7 × 10 in', words: '7x10' },
    { id: '8.5x8.5', label: '8.5 × 8.5 in (square)', words: '8.5x8.5' },
  ];

  D.AUDIENCES = [
    { id: 'adults', label: 'Adults', title: 'for Adults', plural: 'adults' },
    { id: 'women', label: 'Women', title: 'for Women', plural: 'women' },
    { id: 'girls', label: 'Girls', title: 'for Girls', plural: 'girls' },
    { id: 'teens', label: 'Teens', title: 'for Teens', plural: 'teens' },
    { id: 'kids', label: 'Kids', title: 'for Kids', plural: 'kids' },
    { id: 'seniors', label: 'Seniors', title: 'for Seniors', plural: 'seniors' },
    { id: 'men', label: 'Men', title: 'for Men', plural: 'men' },
    { id: 'students', label: 'Students', title: 'for Students', plural: 'students' },
    { id: 'teachers', label: 'Teachers', title: 'for Teachers', plural: 'teachers' },
    { id: 'everyone', label: 'Anyone / no audience', title: '', plural: 'anyone' },
  ];

  // Book types. noun = what goes in the title; syn = backend synonyms; low = KDP "low-content" box applies.
  D.TYPES = {
    lined: {
      label: 'Lined journal / notebook', noun: 'Lined Journal', short: 'Journal', syn: ['journal', 'notebook', 'diary', 'lined notebook', 'writing journal'],
      benefit: 'Daily Writing, Notes & Reflection', verb: 'write, doodle and unwind', thing: 'Lined Pages', low: true, price: [6.99, 9.99],
      bullets: ['Lined pages for journaling, notes, lists and daily thoughts', 'Cute, cheerful cover that looks great on a desk or nightstand', 'Pages are one-sided friendly with clean margins so pens do not bleed through'],
      inside: 'Classic lined pages with comfortable line spacing', pages: 120,
    },
    gratitude: {
      label: 'Gratitude / guided journal', noun: 'Gratitude Journal', short: 'Journal', syn: ['gratitude journal', 'guided journal', 'daily journal', 'mindfulness journal', 'self care journal'],
      benefit: 'Daily Gratitude, Mindfulness & Self-Care', verb: 'reflect, smile and feel calm', thing: 'Guided Prompts', low: true, price: [6.99, 9.99],
      bullets: ['Simple daily prompts to notice the good things in your day', 'Space for gratitude lists, mood check-ins and small wins', 'A gentle 5-minute routine that fits into morning or evening'],
      inside: 'Guided gratitude prompts and mood check-ins', pages: 110,
    },
    planner: {
      label: 'Planner (undated)', noun: 'Undated Planner', short: 'Planner', syn: ['planner', 'undated planner', 'weekly planner', 'daily planner', 'organizer', 'agenda'],
      benefit: 'Weekly Planning, To-Do Lists & Goals', verb: 'plan, organise and stay on track', thing: 'Weekly Spreads', low: true, price: [7.99, 11.99],
      bullets: ['Undated weekly spreads so you can start any day of the year', 'To-do lists, goals, notes and habit space on every spread', 'Cute, calming layout that makes planning feel good'],
      inside: 'Undated weekly and monthly planning pages', pages: 120,
    },
    habit: {
      label: 'Habit / mood tracker', noun: 'Habit Tracker', short: 'Tracker', syn: ['habit tracker', 'mood tracker', 'daily tracker', 'wellness journal', 'self care planner'],
      benefit: 'Daily Habits, Mood & Self-Care Tracking', verb: 'build habits and track your mood', thing: 'Tracker Pages', low: true, price: [6.99, 9.99],
      bullets: ['Monthly habit grids, mood trackers and reflection pages', 'See your progress at a glance and celebrate small wins', 'Start any month: no dates, no pressure'],
      inside: 'Habit grids, mood trackers and reflection pages', pages: 110,
    },
    sketch: {
      label: 'Sketchbook / blank drawing', noun: 'Sketchbook', short: 'Sketchbook', syn: ['sketchbook', 'sketch pad', 'drawing book', 'blank drawing pad', 'doodle book'],
      benefit: 'Drawing, Doodling & Creative Play', verb: 'draw, doodle and dream up ideas', thing: 'Blank Pages', low: true, price: [6.99, 9.99],
      bullets: ['Blank pages for sketching, doodling, lettering and ideas', 'Great for artists, hobbyists, kids and beginners', 'Easy-to-carry size for home, school or travel'],
      inside: 'Blank white pages ready for your art', pages: 110,
    },
    dotgrid: {
      label: 'Dot grid notebook', noun: 'Dot Grid Notebook', short: 'Notebook', syn: ['dot grid notebook', 'dotted journal', 'bullet notebook', 'dot grid journal', 'dotted notebook'],
      benefit: 'Bullet Style Notes, Lists & Sketches', verb: 'plan, sketch and organise', thing: 'Dotted Pages', low: true, price: [6.99, 9.99],
      bullets: ['Dot grid pages for lists, layouts, lettering and sketches', 'Flexible: use it as a planner, notebook or art journal', 'Cute cover with a clean, minimal inside'],
      inside: 'Light dot grid on every page', pages: 120,
    },
    recipe: {
      label: 'Blank recipe book', noun: 'Blank Recipe Book', short: 'Recipe Book', syn: ['recipe book', 'blank recipe journal', 'recipe notebook', 'cookbook to write in', 'recipe organizer'],
      benefit: 'Write Down Your Favourite Family Recipes', verb: 'collect, write and share your favourite recipes', thing: 'Recipe Pages', low: true, price: [8.99, 12.99],
      bullets: ['Room for ingredients, steps, notes and ratings on every recipe page', 'Table of contents so you can find your favourites fast', 'A sweet keepsake or gift for bakers and home cooks'],
      inside: 'Recipe pages with ingredients, method and notes', pages: 110,
    },
    log: {
      label: 'Log book / tracker (any)', noun: 'Log Book', short: 'Log Book', syn: ['log book', 'logbook', 'tracker', 'record book', 'tracking journal'],
      benefit: 'Track, Record & Keep Organised', verb: 'record and keep everything in one place', thing: 'Log Pages', low: true, price: [6.99, 9.99],
      bullets: ['Simple structured pages that are quick to fill in', 'Keep all your records in one tidy cosy book', 'Handy size to keep on a shelf, desk or bag'],
      inside: 'Structured log pages', pages: 110,
    },
    coloring: {
      label: 'Coloring book', noun: 'Coloring Book', short: 'Coloring Book', syn: ['coloring book', 'colouring book', 'coloring pages', 'stress relief coloring', 'relaxing coloring book'],
      benefit: 'Relaxing Designs to Color & Unwind', verb: 'color, relax and unwind', thing: 'Single-Sided Coloring Pages', low: false, price: [7.99, 11.99],
      bullets: ['Easy, charming designs that are relaxing to color', 'Single-sided pages so markers will not bleed through', 'Perfect for colored pencils, gel pens and markers'],
      inside: 'Single-sided coloring pages with bold, clean lines', pages: 50,
    },
    sudoku: {
      label: 'Sudoku puzzle book', noun: 'Sudoku Puzzle Book', short: 'Sudoku', syn: ['sudoku puzzle book', 'sudoku puzzles', 'sudoku book', 'logic puzzles', 'brain games'],
      benefit: 'Easy to Hard Sudoku Puzzles with Solutions', verb: 'relax, think and enjoy', thing: 'Sudoku Puzzles', low: false, price: [6.99, 9.99],
      bullets: ['Puzzles from easy to hard so everyone can play along', 'Large, clear grids that are easy on the eyes', 'Full solutions at the back of the book'],
      inside: 'Large-print sudoku grids with solutions', pages: 110,
    },
    wordsearch: {
      label: 'Word search', noun: 'Word Search Book', short: 'Word Search', syn: ['word search book', 'word search puzzles', 'word find', 'large print word search', 'puzzle book'],
      benefit: 'Themed Word Search Puzzles with Solutions', verb: 'search, smile and relax', thing: 'Word Search Puzzles', low: false, price: [6.99, 9.99],
      bullets: ['Themed puzzles with fun, cosy vocabulary', 'Large print grids that are easy to read', 'Solutions included in the back of the book'],
      inside: 'Large-print word search puzzles with solutions', pages: 110,
    },
    maze: {
      label: 'Maze / activity book', noun: 'Maze Activity Book', short: 'Activity Book', syn: ['maze book', 'maze puzzles', 'activity book', 'kids activity book', 'puzzle activity book'],
      benefit: 'Fun Mazes & Activities with Solutions', verb: 'explore, solve and have fun', thing: 'Maze Puzzles', low: false, price: [6.99, 9.99],
      bullets: ['Mazes that start easy and grow trickier page by page', 'Cute illustrations and fun challenges', 'Solutions included so nobody gets stuck'],
      inside: 'Maze puzzles with solutions', pages: 100,
    },
  };

  // Common low-content-friendly shelves. Paths are Amazon storefront paths — Amazon edits its tree often, so
  // confirm the exact wording in KDP's category picker on the day you publish.
  D.CATEGORIES = [
    { id: 'journal-writing', path: 'Books › Self-Help › Journal Writing', types: ['lined', 'gratitude', 'dotgrid', 'log'], why: 'The main shelf for journals and diaries.' },
    { id: 'guided-journals', path: 'Books › Crafts, Hobbies & Home › Crafts & Hobbies › Guided Journals', types: ['gratitude', 'habit', 'lined'], why: 'Buyers browsing prompts and guided journals.' },
    { id: 'diaries-activity', path: "Books › Children's Books › Activity Books › Diaries", types: ['lined', 'gratitude'], aud: ['kids', 'girls', 'teens'], why: 'Diaries aimed at kids and young teens.' },
    { id: 'time-mgmt', path: 'Books › Business & Money › Skills › Time Management', types: ['planner', 'habit'], why: 'Planners and organisers.' },
    { id: 'self-mgmt', path: 'Books › Self-Help › Personal Transformation', types: ['habit', 'gratitude'], why: 'Habit and self-care trackers.' },
    { id: 'drawing', path: 'Books › Arts & Photography › Drawing', types: ['sketch', 'dotgrid'], why: 'Sketchbooks and drawing pads.' },
    { id: 'adult-coloring', path: 'Books › Crafts, Hobbies & Home › Crafts & Hobbies › Coloring Books for Grown-Ups', types: ['coloring'], aud: ['adults', 'women', 'seniors', 'men', 'everyone'], low: false, why: 'Where adult colouring books are browsed. Not low-content.' },
    { id: 'kids-coloring', path: "Books › Children's Books › Activities, Crafts & Games › Coloring Books", types: ['coloring'], aud: ['kids', 'girls', 'teens'], low: false, why: "Children's colouring shelf." },
    { id: 'sudoku', path: 'Books › Humor & Entertainment › Puzzles & Games › Sudoku', types: ['sudoku'], low: false, why: 'Sudoku shelf.' },
    { id: 'wordsearch', path: 'Books › Humor & Entertainment › Puzzles & Games › Word Search', types: ['wordsearch'], low: false, why: 'Word search shelf.' },
    { id: 'puzzles', path: 'Books › Humor & Entertainment › Puzzles & Games › Puzzles', types: ['sudoku', 'wordsearch', 'maze'], low: false, why: 'General puzzle shelf.' },
    { id: 'mazes', path: "Books › Children's Books › Activity Books › Mazes", types: ['maze'], low: false, why: 'Maze books.' },
    { id: 'activity-books', path: "Books › Children's Books › Activities, Crafts & Games › Activity Books", types: ['maze', 'coloring'], aud: ['kids', 'girls', 'teens'], low: false, why: 'Kids activity books.' },
    { id: 'blank-cookbooks', path: 'Books › Cookbooks, Food & Wine › Cooking Education & Reference', types: ['recipe'], why: 'Blank recipe books and cooking journals.' },
    { id: 'gardening', path: 'Books › Crafts, Hobbies & Home › Gardening & Landscape Design', types: ['log', 'lined', 'planner'], niche: ['garden', 'plant', 'flower', 'herb', 'seed', 'botanical'], why: 'Purpose shelf for garden journals and logs.' },
    { id: 'pets', path: 'Books › Crafts, Hobbies & Home › Pets & Animal Care', types: ['log', 'lined', 'coloring', 'planner'], niche: ['cat', 'dog', 'pet', 'kitten', 'puppy', 'bunny', 'rabbit', 'hamster'], why: 'Purpose shelf for pet lovers and pet care logs.' },
    { id: 'mental-health', path: 'Books › Health, Fitness & Dieting › Mental Health', types: ['gratitude', 'habit', 'lined'], niche: ['anxiety', 'mental', 'mindful', 'calm', 'stress', 'self care', 'wellness', 'healing'], why: 'Purpose shelf for mindfulness and self-care.' },
    { id: 'christian', path: 'Books › Religion & Spirituality › Christian Books & Bibles › Devotionals', types: ['gratitude', 'lined'], niche: ['prayer', 'bible', 'christian', 'faith', 'devotional', 'scripture'], why: 'Prayer and devotional journals.' },
    { id: 'crafts-hobbies', path: 'Books › Crafts, Hobbies & Home › Crafts & Hobbies', types: ['log', 'lined', 'sketch', 'dotgrid'], niche: ['knit', 'crochet', 'sewing', 'craft', 'diy', 'yarn', 'scrapbook'], why: 'Purpose shelf for makers.' },
  ];

  // Rough BSR → daily sales anchor points for PRINT books on Amazon.com (log-log interpolation).
  // Based on widely shared community rules-of-thumb for the Books store (e.g. KDP-author sales trackers and
  // blog tables). Real numbers shift with season, category and day — treat as ±3x. NOT Amazon data.
  D.BSR_CURVE = [[1, 3000], [10, 800], [100, 200], [500, 70], [1000, 40], [5000, 10], [10000, 5], [25000, 2], [50000, 1], [100000, 0.5], [200000, 0.25], [500000, 0.08], [1000000, 0.03], [3000000, 0.005]];

  root.CBB_RL = root.CBB_RL || {};
  root.CBB_RL.DATA = D;
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
