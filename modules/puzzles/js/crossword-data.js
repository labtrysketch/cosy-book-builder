/* Cosy Puzzle Creator — built-in crossword word+clue lists (format: ANSWER|clue). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const T = (id, name, emoji, lines) => ({ id, name, emoji, entries: lines.trim().split("\n").map((l) => { const [a, ...c] = l.split("|"); return { answer: a.trim().toUpperCase(), clue: c.join("|").trim() }; }) });
  NS.cwThemes = [
    T("cosy-home", "Cosy Home", "🛋️", `
BLANKET|Snuggly cover for the sofa
CANDLE|Flickering light with a lovely scent
FIREPLACE|Where logs crackle on a chilly night
SLIPPERS|Soft shoes worn indoors
PILLOW|Fluffy head rest
KETTLE|Boils the water for tea
QUILT|Patchwork bed cover
LANTERN|Cosy light you can carry
CUSHION|Soft square for an armchair
RUG|Floor covering that warms your toes
COCOA|Chocolatey drink with marshmallows
HEARTH|Floor of a fireplace
COTTAGE|Small, snug country home
SOCKS|Knitted foot warmers
CURTAIN|Closes over the window at dusk
SHELF|Place for books and little treasures
TEAPOT|Pours a cup of comfort
WELCOME|Word on a friendly doormat
`),
    T("tea-coffee", "Tea & Coffee", "☕", `
TEAPOT|It pours a pot of tea
LATTE|Espresso with lots of steamed milk
HONEY|Golden stir-in from the bees
LEMON|Tart slice for your tea
BISCUIT|Crunchy treat for dunking
MATCHA|Powdered green tea
JASMINE|Floral tea named for a flower
SAUCER|Plate that sits under a cup
BARISTA|Person who makes your coffee
MOCHA|Coffee with chocolate
CHAI|Spiced milky tea
STEAM|Rises from a hot mug
BREW|To make tea or coffee
SUGAR|Sweet cube or spoonful
CREAM|Poured into coffee
CINNAMON|Warm spice sprinkled on lattes
SCONE|Teatime bake with jam and cream
ESPRESSO|Small, strong shot of coffee
`),
    T("baking", "Bake Shop", "🧁", `
CUPCAKE|Little cake with swirly frosting
FLOUR|White powder that starts most bakes
BUTTER|Creamed with sugar for cookies
WHISK|Wire tool for beating eggs
OVEN|Hot box that bakes your bread
DOUGH|Soft mix before it's baked
MUFFIN|Breakfast cake with blueberries
COOKIE|Round treat with chocolate chips
SPRINKLES|Tiny colourful toppings
ICING|Sweet topping on a cake
APRON|Keeps flour off your clothes
PASTRY|Flaky pie crust
BROWNIE|Fudgy chocolate square
CROISSANT|Buttery French crescent
VANILLA|Sweet extract in cake batter
DONUT|Ring-shaped treat
MERINGUE|Fluffy baked egg whites
RECIPE|Instructions for making a dish
`),
    T("garden", "Cottage Garden", "🌷", `
TULIP|Cup-shaped spring flower
DAISY|White petals and a yellow centre
LAVENDER|Purple, sweet-smelling herb
SUNFLOWER|Tall bloom that follows the sun
TROWEL|Tiny garden shovel
BUTTERFLY|Flutters from flower to flower
LADYBUG|Red beetle with black spots
SEEDS|Plant these in spring
COMPOST|Rotted leaves that feed the soil
PETAL|Colourful part of a flower
BLOSSOM|Flower on a fruit tree
HEDGE|Row of shrubs along a path
BUMBLEBEE|Fuzzy buzzer that loves flowers
MARIGOLD|Orange flower for the veg patch
PANSY|Flower with a little face
GREENHOUSE|Glass home for tender plants
CLOVER|Lucky leaf with three or four parts
POPPY|Red wildflower
`),
    T("kawaii-animals", "Cute Animals", "🐰", `
BUNNY|Hops and loves carrots
KITTEN|Baby cat
PUPPY|Baby dog
PANDA|Black and white bamboo muncher
HAMSTER|Tiny pet that stuffs its cheeks
DUCKLING|Fluffy baby quacker
LAMB|Baby sheep
PIGLET|Pink baby farm animal
KOALA|Sleepy tree-hugger from Australia
OTTER|Floats on its back holding paws
HEDGEHOG|Spiky little garden visitor
PENGUIN|Waddling bird in a tuxedo
SQUIRREL|Buries acorns for winter
TURTLE|Slow friend with a shell
FAWN|Baby deer
OWL|Night bird that says hoo
LLAMA|Fluffy mountain animal
SLOTH|The slowest, sleepiest animal
`),
    T("winter", "Winter Wonderland", "❄️", `
SNOWMAN|Built with a carrot nose
SNOWFLAKE|Each one is unique
MITTENS|Keep your hands toasty
SCARF|Wrapped around your neck
SLEIGH|Santa's ride
ICICLE|Frozen drip from the roof
FROST|Sparkly coat on windows
IGLOO|House made of ice blocks
SLEDDING|Racing down a snowy hill
SKATING|Gliding on ice
BLIZZARD|Heavy snowstorm
SNOWBALL|Thrown in a friendly fight
CHIMNEY|Santa's way into the house
COCOA|Hot drink for cold days
BEANIE|Knitted hat
EVERGREEN|Tree that stays green all year
FIRESIDE|Cosiest spot on a snowy night
WOOLLY|Made of knitted sheep fluff
`),
    T("ocean", "Seaside", "🐚", `
SEASHELL|Hold it to your ear to hear the sea
STARFISH|Five-armed sea creature
SEAHORSE|Tiny swimmer with a curly tail
DOLPHIN|Playful, clever sea mammal
TURTLE|Sea creature that returns to the beach to nest
OCTOPUS|Eight-armed swimmer
JELLYFISH|Floaty and wobbly with tentacles
CRAB|Sideways walker with claws
CORAL|Colourful reef builder
LIGHTHOUSE|Tower that guides ships
SANDCASTLE|Built with a bucket on the beach
ANCHOR|Heavy hook that holds a boat
SAILBOAT|Ship moved by the wind
SEAGULL|Beach bird that steals chips
PEARL|Shiny gem made in an oyster
TIDE|Rises and falls twice a day
DRIFTWOOD|Smooth wood washed up by the sea
HARBOR|Safe place for boats
`),
    T("autumn", "Autumn Harvest", "🍂", `
PUMPKIN|Carved into a jack-o'-lantern
SCARECROW|Keeps birds out of the field
HARVEST|Gathering the crops
CIDER|Warm spiced apple drink
MAPLE|Tree with bright red leaves
HAYRIDE|Bumpy wagon trip at the farm
ACORN|Seed of an oak tree
SWEATER|Knitted pullover for crisp days
BONFIRE|Big, crackling outdoor fire
ORCHARD|Where apples grow
GOURD|Hard-shelled squash for decorating
CINNAMON|Spice in apple pie
SQUASH|Orange autumn vegetable
CRANBERRY|Tart red berry for the feast
WALNUT|Wrinkly nut in a hard shell
FOLIAGE|Colourful autumn leaves
CORNFIELD|Tall golden crop in a maze
CHESTNUT|Roasted over an open fire
`),
    T("books", "Reading Nook", "📚", `
NOVEL|Long story in a book
LIBRARY|Building full of books to borrow
BOOKMARK|Holds your place
CHAPTER|Part of a book
AUTHOR|Writes the story
POETRY|Verses and rhymes
SHELF|Where books sit
PAPERBACK|Soft-cover book
HARDCOVER|Sturdy-cover book
BOOKWORM|Someone who loves to read
MYSTERY|Story where you solve the crime
FANTASY|Tales of dragons and magic
ROMANCE|Love story genre
CLASSIC|Old book that is still loved
SPINE|Backbone of a book
PLOT|What happens in a story
ARMCHAIR|Comfy seat for reading
READER|You, curled up with a book
`),
    T("space", "Cosy Space", "🌙", `
MOON|Shines at night, circles the Earth
STAR|Twinkles in the night sky
PLANET|Earth is one
COMET|Icy visitor with a glowing tail
GALAXY|Our home is the Milky Way
ROCKET|Blasts off from a launch pad
ASTRONAUT|Space traveller
ORBIT|Path around a planet
METEOR|Shooting star
NEBULA|Colourful cloud of space dust
TELESCOPE|Brings faraway stars closer
SATURN|Planet with beautiful rings
JUPITER|Biggest planet
MARS|The red planet
VENUS|Hot planet next to Earth
ECLIPSE|When the moon hides the sun
GRAVITY|Keeps your feet on the ground
CRESCENT|Thin curved moon shape
`)
  ];
  NS.cwThemeById = (id) => NS.cwThemes.find((t) => t.id === id);
})(typeof window !== "undefined" ? window : globalThis);
