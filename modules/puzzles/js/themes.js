/* Cosy Puzzle Creator — built-in cosy word themes (used by Word Search and Word Scramble).
   Underscore = a space in the printed word bank (the letters are joined in the grid). */
(function (root) {
  const NS = (root.CBBP = root.CBBP || {});
  const T = (id, name, emoji, words) => ({ id, name, emoji, words: words.trim().split(/\s+/) });
  NS.themes = [
    T("cosy-home", "Cosy Home", "🛋️", "blanket pillow candle fireplace slippers cushion armchair lantern rug throw quilt kettle mug window curtain bookshelf sofa warmth hearth cottage lamp socks teapot basket cocoa knitting shelf welcome comfort"),
    T("winter", "Winter Wonderland", "❄️", "snowflake snowman sleigh mittens scarf icicle frost blizzard igloo sledding skating snowball woolly toboggan penguin evergreen cocoa chimney fireside mistletoe winter sparkle glacier snowy flurry beanie"),
    T("tea-coffee", "Tea & Coffee Time", "☕", "teapot teacup latte espresso mocha cappuccino barista saucer biscuit honey lemon chai matcha oolong jasmine kettle steam brew sugar cream caramel cinnamon vanilla scone cafe mug pourover beans"),
    T("baking", "Bake Shop Treats", "🧁", "cupcake muffin cookie brownie pastry croissant donut pie cake bread dough flour sugar butter whisk icing sprinkles frosting oven apron cinnamon vanilla scone tart eclair macaron biscuit crumb meringue"),
    T("garden", "Cottage Garden", "🌷", "tulip daisy lavender sunflower rose peony pansy poppy marigold violet butterfly ladybug bumblebee trowel watering_can seeds soil compost greenhouse petal blossom stem bloom hedge trellis fern clover garden"),
    T("kawaii-animals", "Kawaii Animals", "🐰", "bunny kitten puppy panda hamster duckling lamb piglet chick koala otter fawn hedgehog penguin bear squirrel fox owl seal turtle llama sloth bee frog mouse unicorn dolphin lamb"),
    T("forest", "Woodland Forest", "🌲", "acorn mushroom fern moss owl fox deer squirrel hedgehog rabbit badger pinecone oak maple birch cedar willow brook meadow toadstool cabin firefly trail twig leaf bark canopy"),
    T("ocean", "Seaside Shells", "🐚", "seashell starfish seahorse dolphin whale turtle octopus jellyfish crab lobster coral reef lighthouse sandcastle driftwood anchor sailboat seagull pearl tide wave dune harbor beach shore mermaid kelp"),
    T("autumn", "Autumn Harvest", "🍂", "pumpkin acorn scarecrow harvest apple cider maple hayride cornfield pinecone sweater bonfire crisp orchard gourd cinnamon squash scarf cozy leaves migrate thanksgiving cranberry walnut chestnut foliage"),
    T("christmas", "Cosy Christmas", "🎄", "ornament stocking reindeer snowman gingerbread wreath tinsel holly candy_cane carols garland sleigh present ribbon angel bells fireplace cookies mistletoe nutcracker elf star tree lights snowflake mittens"),
    T("spring", "Springtime", "🌸", "blossom tulip daffodil crocus robin nest bunny chick lamb rainbow raindrop puddle umbrella seedling meadow butterfly bumblebee breeze sunshine easter picnic kite bloom greenery lilac showers"),
    T("books", "Cosy Reading Nook", "📚", "novel library bookmark chapter author story poetry sonnet reading shelf paperback hardcover bookworm fiction mystery fantasy romance classic spine pages cover plot character reader armchair blanket tea"),
    T("picnic", "Sunny Picnic", "🧺", "basket blanket sandwich lemonade strawberry watermelon cheese grapes cookies napkin cooler sunshine meadow ants butterfly kite frisbee salad pastry berries peach picnic breeze shade thermos cupcake pretzel"),
    T("camping", "Cosy Camping", "⛺", "tent campfire marshmallow sleeping_bag lantern backpack compass trail hiking canoe lake stars flashlight smores binoculars pinecone cabin forest sunrise thermos hammock kettle cocoa canteen map blanket"),
    T("cats", "Cat Cafe", "🐱", "kitten whiskers purr paws tabby siamese calico fluffy catnip yarn scratching_post cuddle nap tail meow collar bell cushion sunbeam mittens basket mouse cream pounce curious stretch cosy"),
    T("dogs", "Happy Puppies", "🐶", "puppy bone collar leash fetch bark tail paws beagle poodle corgi husky labrador spaniel retriever treat kennel walk squeaky ball cuddle wag fluffy rescue biscuit snuggle sniff zoomies"),
    T("space", "Cosy Space", "🌙", "moon star planet comet galaxy rocket astronaut orbit meteor nebula telescope saturn jupiter mars venus earth sunrise constellation eclipse gravity cosmos stardust crescent twinkle milky_way lunar aurora"),
    T("halloween", "Friendly Halloween", "🎃", "pumpkin ghost candy costume lantern bat black_cat broomstick cauldron witch spider cobweb moon owl scarecrow treats haunted skeleton mummy potion spooky giggle party apple cider mask"),
    T("valentine", "Sweet Valentine", "💗", "heart cupid roses chocolate card candy sweetheart kiss flowers ribbon love balloon teddy poem bouquet romance darling dessert cuddle friendship letter angel perfume pink lace forever"),
    T("farm", "Little Farm", "🐑", "barn tractor hay chicken cow sheep pig goat duck horse rooster fence harvest pasture scarecrow orchard eggs milk wool apple carrot field farmer silo windmill pond meadow lamb"),
    T("travel", "Cosy Getaway", "🧳", "suitcase passport ticket airport train station map compass hotel cabin beach island sunset postcard souvenir camera journey adventure backpack harbor ferry lighthouse trail mountain valley picnic road_trip"),
    T("kitchen", "Cosy Kitchen", "🍲", "soup stew spoon whisk spatula ladle saucepan skillet teapot oven apron recipe simmer chop stir bake cheese bread butter noodles pasta spices basil thyme garlic onion pepper kettle")
  ];
  NS.themeById = (id) => NS.themes.find((t) => t.id === id);
  NS.cleanWord = (w) => String(w).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  NS.wordLetters = (w) => String(w).toUpperCase().replace(/[^A-Z]/g, "");
})(typeof window !== "undefined" ? window : globalThis);
