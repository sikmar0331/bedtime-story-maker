/*
 * 睡前故事素材（原創）— Bedtime story material (original).
 * All sentences, templates and characters in this file are original work
 * by sikmar0331, released under the MIT License.
 *
 * Tokens like {name} are filled in by js/story.js.
 * A token starting with an upper-case letter (e.g. {Friend}) means
 * "the same value with the first letter capitalised" (used in English).
 *
 * 中文素材不使用「他／她」，一律用名字、「小朋友」或「牠」。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BSMStoryData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------
  // 段落結構：每種長度依序使用的段落位置
  // ---------------------------------------------------------------
  var STRUCTURE = {
    short: ['opening', 'meet', 'problem', 'resolve', 'closing'],
    medium: ['opening', 'setting', 'meet', 'problem', 'attempt', 'resolve', 'glow', 'closing'],
    long: ['opening', 'setting', 'meet', 'wander', 'problem', 'attempt', 'twist', 'resolve', 'glow', 'homeward', 'winddown', 'closing']
  };

  var ORDER = {
    types: ['child', 'animal', 'robot', 'cloud', 'star'],
    places: ['forest', 'beach', 'space', 'village', 'garden', 'snow'],
    morals: ['courage', 'sharing', 'honesty', 'kindness', 'patience', 'gratitude'],
    lengths: ['short', 'medium', 'long']
  };

  // 主角種類的跨語言穩定 id（與各語言 kinds 陣列逐一對應，順序不可改：
  // 同一 seed 在中、英文都會選到同一個 index → 同一個 id → 同一張插圖）
  var KIND_IDS = {
    child: ['child'],
    animal: ['bunny', 'hedgehog', 'fox', 'bear', 'raccoon'],
    robot: ['robot'],
    cloud: ['cloud'],
    star: ['star']
  };

  // =================================================================
  // 繁體中文
  // =================================================================
  var zh = {
    defaultName: '小明',
    lengths: {
      short: { label: '短（5 段）' },
      medium: { label: '中（8 段）' },
      long: { label: '長（12 段）' }
    },

    types: {
      child: {
        label: '小孩',
        kinds: ['小朋友'],
        kindIds: KIND_IDS.child,
        intro: [
          '{name}是一個愛笑的小朋友，口袋裡總是裝滿了好奇心。',
          '{name}是一個喜歡問「為什麼」的小朋友，眼睛亮亮的，像兩顆小星星。',
          '{name}是一個走路時會哼著歌的小朋友，最喜歡在睡前聽故事。'
        ],
        goes: '邁開小步子',
        go: '走',
        hands: '小手',
        sleepPose: '把小被子拉到下巴，慢慢閉上了眼睛'
      },
      animal: {
        label: '小動物',
        kinds: ['小兔子', '小刺蝟', '小狐狸', '小熊', '小浣熊'],
        kindIds: KIND_IDS.animal,
        intro: [
          '{name}是一隻好奇的{kind}，小鼻子總是動來動去。',
          '{name}是一隻圓滾滾的{kind}，最喜歡在草地上翻跟斗。',
          '{name}是一隻耳朵很靈的{kind}，連葉子落地的聲音都聽得見。'
        ],
        goes: '蹦蹦跳跳地',
        go: '跳',
        hands: '小爪子',
        sleepPose: '縮成圓圓的一團，慢慢閉上了眼睛'
      },
      robot: {
        label: '機器人',
        kinds: ['小機器人'],
        kindIds: KIND_IDS.robot,
        intro: [
          '{name}是一個圓滾滾的小機器人，胸口有一盞會發出暖光的小燈。',
          '{name}是一個用小螺絲和好多好奇心做成的小機器人，走起路來會輕輕地叮叮響。',
          '{name}是一個頭上有根小天線的小機器人，開心的時候，天線會轉圈圈。'
        ],
        goes: '喀啦喀啦地滾著',
        go: '滾',
        hands: '機器小手',
        sleepPose: '把胸口的小燈調成最暗的晚安模式，慢慢閉上了眼睛'
      },
      cloud: {
        label: '小雲朵',
        kinds: ['小雲朵'],
        kindIds: KIND_IDS.cloud,
        intro: [
          '{name}是一朵軟綿綿的小雲朵，可以飄得高高的，也可以飄得低低的。',
          '{name}是一朵白白胖胖的小雲朵，摸起來像剛曬好的棉被。',
          '{name}是一朵愛做夢的小雲朵，常常變成各種形狀，逗大家開心。'
        ],
        goes: '慢悠悠地飄著',
        go: '飄',
        hands: '軟軟的雲朵手',
        sleepPose: '把自己捏成一個蓬蓬的小枕頭，慢慢閉上了眼睛'
      },
      star: {
        label: '小星星',
        kinds: ['小星星'],
        kindIds: KIND_IDS.star,
        intro: [
          '{name}是一顆會眨眼的小星星，身上的光像一盞溫溫的小夜燈。',
          '{name}是一顆從夜空溜下來玩的小星星，走到哪裡，哪裡就亮亮的。',
          '{name}是一顆亮晶晶的小星星，笑起來的時候，會發出淡淡的金光。'
        ],
        goes: '一閃一閃地飛著',
        go: '飛',
        hands: '星光小手',
        sleepPose: '把身上的光調得小小的、柔柔的，慢慢閉上了眼睛'
      }
    },

    places: {
      forest: {
        label: '森林',
        place: '森林', placeAt: '森林裡',
        path: '長滿青苔的小路', spot: '老橡樹底下',
        obstacle: '一座搖搖晃晃的小木橋', obstacleShort: '小木橋',
        dark: '一個黑漆漆的樹洞',
        little: '一隻迷路的小松鼠', littleShort: '小松鼠', littleOne: '一隻小松鼠',
        helpDone: '把小松鼠送回了大松樹上的家',
        food: [['一小籃紅通通的野莓', '野莓'], ['一把香香的松子', '松子']],
        treasure: [['一顆亮晶晶的藍色小石頭', '藍色小石頭'], ['一根漂亮的金色羽毛', '金色羽毛']],
        waitWhat: '那朵只在夜裡開的月光花會開花',
        waitDone: '月光花的花瓣一片一片地打開，發出淡淡的銀光',
        material: '小樹枝', build: '一座小木屋', buildShort: '小木屋',
        shy: '一隻害羞的小鹿', shyShort: '小鹿', shyFrom: '大樹後面',
        bed: '老橡樹下軟軟的青苔上',
        sights: [
          '高高的樹枝上掛著月光，像一條一條銀色的絲帶。',
          '落葉鋪滿了地面，踩上去沙沙作響，像在說悄悄話。',
          '遠遠的草叢裡，幾點小小的螢光飄來飄去。',
          '大樹們站得直直的，好像在替睡著的小動物站崗。'
        ],
        sounds: ['貓頭鷹在樹上咕咕地叫', '小溪在石頭間叮叮咚咚地唱歌', '晚風穿過樹葉沙沙地響'],
        friends: [
          ['提燈螢火蟲', '一隻提著小燈籠的螢火蟲'],
          ['老石龜', '一隻背殼上長著青苔、走路慢吞吞的老石龜'],
          ['啄木鳥阿姨', '一位愛哼歌的啄木鳥阿姨']
        ]
      },
      beach: {
        label: '海邊',
        place: '海邊', placeAt: '海邊',
        path: '軟軟的沙灘', spot: '大礁石旁邊',
        obstacle: '一排滑溜溜的礁石', obstacleShort: '礁石',
        dark: '一個安安靜靜的海蝕洞',
        little: '一隻找不到新家的小寄居蟹', littleShort: '小寄居蟹', littleOne: '一隻小寄居蟹',
        helpDone: '幫小寄居蟹找到了一個大小剛剛好的新貝殼',
        food: [['一袋脆脆的海苔餅乾', '海苔餅乾'], ['一串甜甜的葡萄', '葡萄']],
        treasure: [['一個粉紅色的螺旋貝殼', '螺旋貝殼'], ['一片圓圓的藍色海玻璃', '海玻璃']],
        waitWhat: '潮水退了以後，沙灘上會出現一個個小小的潮池',
        waitDone: '潮水悄悄退開，沙灘上露出一個個小潮池，裡面有小魚在睡覺',
        material: '濕濕的沙子', build: '一座沙堡', buildShort: '沙堡',
        shy: '一隻害羞的小海龜', shyShort: '小海龜', shyFrom: '浪花邊',
        bed: '一個像搖籃一樣的大貝殼裡',
        sights: [
          '海浪一下一下輕輕拍著沙灘，好像大海在慢慢地呼吸。',
          '月光在海面上鋪了一條亮晶晶的銀色小路。',
          '沙灘上的小貝殼閃閃發亮，像撒了一地的鈕扣。',
          '遠遠的燈塔一亮一暗，好像在跟大家說晚安。'
        ],
        sounds: ['海浪嘩啦嘩啦地拍著沙灘', '海鷗在礁石上咕咕地說夢話', '海風呼呼地吹過沙丘'],
        friends: [
          ['海星爺爺', '一位愛吹泡泡的海星爺爺'],
          ['小海豚', '一隻會唱溫柔歌曲的小海豚'],
          ['老海鷗', '一隻喜歡收集貝殼的老海鷗']
        ]
      },
      space: {
        label: '太空',
        place: '太空', placeAt: '太空中',
        path: '一閃一閃的星星小路', spot: '彎彎的月亮角上',
        obstacle: '一座用星星鋪成的星星橋', obstacleShort: '星星橋',
        dark: '月亮背面那片黑黑的影子',
        little: '一顆跟不上隊伍的小流星', littleShort: '小流星', littleOne: '一顆小流星',
        helpDone: '陪著小流星追上了星星隊伍',
        food: [['一袋會發光的星星糖', '星星糖'], ['一塊軟綿綿的月亮麵包', '月亮麵包']],
        treasure: [['一顆銀色的彗星小石頭', '彗星小石頭'], ['一小瓶亮晶晶的星塵', '星塵瓶']],
        waitWhat: '會有一場小小的流星雨',
        waitDone: '一道、兩道、三道……流星像銀色的絲線，輕輕畫過天空，流星雨開始了',
        material: '亮亮的星星碎片', build: '一座星星塔', buildShort: '星星塔',
        shy: '一顆害羞的小彗星', shyShort: '小彗星', shyFrom: '月亮後面',
        bed: '一團像棉被一樣柔軟的星雲裡',
        sights: [
          '一顆顆行星像彩色的大氣球，慢慢地飄過去。',
          '星星到處都是，近的、遠的，像撒在深藍色絨布上的糖粒。',
          '一團淡紫色的星雲，像棉花糖一樣慢慢飄著。',
          '遠遠的地球藍藍綠綠的，像一顆正在打瞌睡的彈珠。'
        ],
        sounds: ['星星們叮叮地哼著小小的歌', '彗星咻地一聲輕輕飛過', '遠方的星雲沙沙地輕響'],
        friends: [
          ['彗星奶奶', '一位戴著圓帽子的彗星奶奶'],
          ['小衛星', '一顆有點迷糊的小衛星'],
          ['星星郵差', '一位專門幫星星們送信的郵差']
        ]
      },
      village: {
        label: '山村',
        place: '山村', placeAt: '山村裡',
        path: '彎彎曲曲的石板路', spot: '村口的大樹下',
        obstacle: '一段又長又陡的石階', obstacleShort: '石階',
        dark: '老穀倉後面那個黑黑的角落',
        little: '一隻和羊群走散的小羊', littleShort: '小羊', littleOne: '一隻小羊',
        helpDone: '陪著小羊找到了羊媽媽',
        food: [['幾顆熱呼呼的烤地瓜', '烤地瓜'], ['一罐香香的蜂蜜餅乾', '蜂蜜餅乾']],
        treasure: [['一個小小的銅鈴鐺', '銅鈴鐺'], ['一條手織的紅圍巾', '紅圍巾']],
        waitWhat: '月亮會從山的後面爬上來，把整個村子照得亮亮的',
        waitDone: '圓圓的月亮從山後面探出頭來，屋頂、小路和稻田都鋪上了一層銀光',
        material: '圓圓的小石頭', build: '一座石頭塔', buildShort: '石頭塔',
        shy: '一隻害羞的小青蛙', shyShort: '小青蛙', shyFrom: '稻田邊的草叢裡',
        bed: '小木屋窗邊那張暖暖的小床上',
        sights: [
          '山坡上的小房子一間挨著一間，窗戶透出黃黃暖暖的光。',
          '稻田在月光下閃著光，像一面一面平平的小鏡子。',
          '煙囪冒出一縷縷白煙，空氣裡還留著晚飯的香味。',
          '高高的山圍在村子四周，像幾位打著瞌睡的大巨人在守夜。'
        ],
        sounds: ['稻田裡的青蛙呱呱地唱歌', '屋簷下的風鈴叮叮噹噹地響', '遠遠的小狗偶爾輕輕叫一聲'],
        friends: [
          ['山羊奶奶', '一位很會煮熱茶的山羊奶奶'],
          ['大黃狗', '一隻總是搖著尾巴的大黃狗'],
          ['敲鐘的老松鼠', '一隻負責敲村子晚鐘的老松鼠']
        ]
      },
      garden: {
        label: '花園',
        place: '花園', placeAt: '花園裡',
        path: '鋪著小石子的花園小徑', spot: '玫瑰花叢旁邊',
        obstacle: '一排橫過小池塘的踏腳石', obstacleShort: '踏腳石',
        dark: '大南瓜葉子底下那片黑黑的地方',
        little: '一隻翅膀被露水打濕、飛不起來的小瓢蟲', littleShort: '小瓢蟲', littleOne: '一隻小瓢蟲',
        helpDone: '用柔軟的花瓣把小瓢蟲的翅膀擦乾了',
        food: [['一小盒紅紅的草莓', '草莓'], ['幾塊香香的蜂蜜蛋糕', '蜂蜜蛋糕']],
        treasure: [['一條像珍珠一樣的露珠項鍊', '露珠項鍊'], ['一把小小的銀色鑰匙', '銀色鑰匙']],
        waitWhat: '那顆胖胖的花苞會開花',
        waitDone: '胖胖的花苞輕輕一抖，花瓣一片、兩片、三片地張開，香香的味道飄滿了整座花園',
        material: '小樹枝和葉子', build: '一座葉子涼亭', buildShort: '葉子涼亭',
        shy: '一隻害羞的小田鼠', shyShort: '小田鼠', shyFrom: '花叢底下',
        bed: '花園角落一片又大又軟的葉子上',
        sights: [
          '花朵們都合上了花瓣，像一個個睡著的小燈籠。',
          '露珠掛在葉子尖上，映著月光，一閃一閃的。',
          '夜裡開的小白花悄悄散發著香味，整座花園都香香的。',
          '小池塘裡的睡蓮靜靜地漂著，像一艘艘小船。'
        ],
        sounds: ['蟋蟀在草叢裡唧唧地拉小提琴', '池塘邊的青蛙咕咚一聲跳進水裡', '晚風吹過花叢，花瓣沙沙地響'],
        friends: [
          ['向日葵姊姊', '一株會說悄悄話的向日葵姊姊'],
          ['蜜蜂阿姨', '一位忙了一整天、正準備回家的蜜蜂阿姨'],
          ['蝸牛弟弟', '一隻慢慢爬的蝸牛弟弟']
        ]
      },
      snow: {
        label: '雪地',
        place: '雪地', placeAt: '雪地上',
        path: '白白軟軟的雪路', spot: '結冰的小湖旁邊',
        obstacle: '一個又長又滑的雪坡', obstacleShort: '雪坡',
        dark: '一個深深的雪洞',
        little: '一隻冷得發抖的小麻雀', littleShort: '小麻雀', littleOne: '一隻小麻雀',
        helpDone: '圍在小麻雀身邊，讓牠慢慢暖和了起來',
        food: [['一袋暖暖的糖炒栗子', '栗子'], ['一盒烤得香香的薑餅', '薑餅']],
        treasure: [['一隻毛茸茸的白手套', '白手套'], ['一顆像冰糖一樣透明的冰晶', '冰晶']],
        waitWhat: '天邊會出現像彩帶一樣的光',
        waitDone: '天邊慢慢亮起綠綠的、紫紫的光帶，像有人在天空輕輕揮著彩帶',
        material: '雪磚', build: '一座小小的雪城堡', buildShort: '雪城堡',
        shy: '一隻害羞的小海豹', shyShort: '小海豹', shyFrom: '雪堆後面',
        bed: '小雪屋裡厚厚的毛毯上',
        sights: [
          '雪花一片一片飄下來，像天空在輕輕撒糖霜。',
          '整片雪地白白亮亮的，月光一照，好像鋪滿了小星星。',
          '松樹戴著白白的雪帽子，安安靜靜地站著。',
          '呼一口氣，就變成一朵小小的白雲，慢慢飄走了。'
        ],
        sounds: ['雪花落在松枝上沙沙地輕響', '腳下的雪咯吱咯吱地響', '遠方的風呼呼地吹過山坡'],
        friends: [
          ['雪人先生', '一位圍著紅圍巾的雪人先生'],
          ['企鵝爺爺', '一位戴著毛線帽的企鵝爺爺'],
          ['北極熊媽媽', '一位又大又溫柔的北極熊媽媽']
        ]
      }
    },

    frames: {
      opening: [
        '這是一個星星眨著眼睛的晚上。{intro}今晚，{name}想去{place}走一走，看看夜裡的{place}是什麼樣子。',
        '{intro}吃過晚飯、洗好澡以後，{name}望著窗外的月亮，心裡想：「今晚的{place}，一定很美吧。」',
        '月亮剛剛爬上天空。{intro}{name}輕輕地對自己說：「睡覺以前，去{place}散個步吧！」',
        '這是一個安安靜靜的晚上。{intro}晚風輕輕吹過來，好像在邀請{name}到{place}去玩。',
        '天色慢慢變成深藍色。{intro}今天，{name}有一個小小的計畫：在睡覺以前，到{place}去看一看。',
        '這個故事發生在很久很久以前，也可能就在昨天晚上。{intro}那天夜裡，晚風悄悄地說：「來{place}吧。」'
      ],
      setting: [
        '{name}{goes}，沿著{path}一路往前。{sight}',
        '夜晚的{place}好安靜。{sight}仔細聽，還能聽見{sound}。',
        '一到{place}，{name}就忍不住「哇」了一聲。{sight}',
        '{place}在月光下，像蓋上了一條銀色的薄被子。{sight}遠遠的，{sound}。',
        '{name}{goes}，一路上東看看、西看看。{sight}'
      ],
      meet: [
        '在{spot}，{name}遇見了{friendIntro}。{friend}笑著說：「晚安呀，{name}！歡迎來到{place}。」',
        '「嗨！」一個親切的聲音說。{name}轉頭一看，原來是{friendIntro}。{friend}說，今晚的{place}特別適合散步。',
        '{name}正看得入迷，{friendIntro}來到了身邊。{friend}笑瞇瞇地問：「要不要一起走走？」',
        '沒走多遠，{name}就碰到了老朋友{friend}。{name}和{friend}每次見面，都有說不完的話。',
        '{placeAt}有很多夜裡才醒來的朋友，其中最親切的，就是{friendIntro}。{friend}一看見{name}，就開心地打招呼。'
      ],
      wander: [
        '{name}和{friend}一邊走，一邊聊天，聊今天吃了什麼，也聊明天想做什麼。{sight2}',
        '走著走著，{name}發現了好多小驚喜。{sight2}',
        '一路上，{sound2}，聽起來就像一首溫柔的晚安曲。',
        '{name}學著{friend}的樣子，放慢腳步，仔細看看{placeAt}的每一個角落。{sight2}',
        '{friend}帶著{name}來到一個地方，說：「這裡是我最喜歡的角落。」{sight2}'
      ],
      homeward: [
        '天越來越晚了，{friend}打了一個小小的呵欠。{name}也揉揉眼睛，說：「該回家睡覺了。」',
        '月亮爬得更高了。{name}和{friend}揮揮手說晚安，約好下次再一起玩。',
        '回去的路上，{name}一邊{go}，一邊在心裡哼著晚安歌。{sight3}',
        '{friend}陪{name}走到{path}的盡頭，輕輕說：「晚安，做個好夢。」{name}也小聲回答：「晚安，謝謝你陪我。」'
      ],
      winddown: [
        '風變得好輕好輕，四周的聲音也越來越小。{place}慢慢地、慢慢地，睡著了。',
        '{name}的眼皮越來越重，像兩片小小的葉子，輕輕地往下垂。',
        '星星一顆一顆地眨著眼，好像在說：「晚安、晚安。」{name}也小小聲地回答：「晚安。」',
        '{name}躺在{bed}，看著天上的月亮。月亮好圓、好亮、好溫柔，好像在輕輕地拍著{name}。',
        '四周安安靜靜的，只剩下輕輕的呼吸聲。吸氣……吐氣……吸氣……吐氣……'
      ],
      closing: [
        '{name}回到{bed}，{sleepPose}。月亮溫柔地照著，星星輕輕地眨著。晚安，{name}。晚安，{place}。晚安……',
        '夜深了。{name}躺在{bed}，想著今天的小冒險，{sleepPose}。風輕輕的，夢甜甜的。不知不覺，就睡著了。',
        '{name}打了一個大大的呵欠，{sleepPose}。今晚的故事就說到這裡。現在換你了：深深吸一口氣，再輕輕吐出來。晚安，好夢。',
        '月光像一條軟軟的被子，蓋在{place}，也蓋在{name}身上。{name}{sleepPose}。噓……{name}睡著了。你也一起，安心地睡吧。',
        '{name}在{bed}找到一個最舒服的位置，{sleepPose}。星星們放低了聲音，風也放輕了腳步。晚安，親愛的{kind}。晚安，親愛的你。',
        '今晚的{place}好美，{name}的夢一定也很甜。{name}{sleepPose}，呼吸變得又輕又長。一、二、三……晚安。'
      ]
    },

    morals: {
      courage: {
        label: '勇氣',
        titles: ['{name}的勇敢小步', '{place}裡的一小步', '{name}和撲通撲通的心'],
        plots: [
          {
            problem: '走著走著，前面出現了{obstacle}。{friend}已經在{obstacleShort}的另一頭，對著{name}揮揮手。{name}的心撲通撲通地跳，腳步停了下來。',
            attempt: '{name}深深吸一口氣，再慢慢吐出來。「我可以先走一小步。」{name}小聲地對自己說。',
            twist: '走到一半，{name}忍不住往下看了一眼，心又怦怦跳了起來。{name}停下來，閉上眼睛數了三下：一、二、三。',
            resolve: '{name}一步、一步，慢慢地往前，終於走完了{obstacleShort}。{friend}開心地說：「你做到了！」{name}笑了出來，沒想到一小步一小步，也能走得這麼遠。'
          },
          {
            problem: '經過{dark}的時候，裡面傳來小小的聲音：「嗚……嗚……」{name}有點害怕，黑黑的地方，會不會有什麼呢？',
            attempt: '{name}握緊{hands}，往前靠近了一點點，小小聲地問：「有人在裡面嗎？」',
            twist: '裡面安靜了一下，接著又傳來一聲「嗚……」。{name}把所有的勇氣都找出來，又往前了一步。',
            resolve: '原來是{little}躲在裡面，因為太黑了，不敢出來。{name}輕輕地說：「別怕，我陪你。」兩個小傢伙一起慢慢走出來，月光正好照在身上，暖暖的。'
          },
          {
            problem: '{friend}問大家，誰願意為今晚的月亮唱一首歌。{name}很想試試看，可是聲音卡在喉嚨裡，臉也熱熱的。',
            attempt: '{name}看看{friend}，{friend}點點頭，眨眨眼睛，好像在說：「沒關係，試試看。」',
            twist: '{name}唱第一句的時候，聲音小小的、抖抖的，像一片在風裡搖晃的葉子。',
            resolve: '可是唱著唱著，聲音越來越穩。唱完的時候，{friend}和{placeAt}的小生命們都輕輕地拍手。{name}的心裡，像點亮了一盞小小的燈。'
          }
        ],
        glow: [
          '回家的路上，{name}覺得心裡有一盞小燈亮了起來。原來勇敢不一定要很大聲、很厲害，有時候只是輕輕地多走一步。',
          '{friend}說：「害怕的時候，心會跳得很快，這沒關係。你還是願意試試看，這就很了不起。」{name}聽了，笑得眼睛彎彎的。',
          '{name}摸摸自己的胸口，撲通撲通的心跳慢慢變得平穩。下一次再遇到害怕的事，{name}想，就先深呼吸，再走一小步吧。',
          '夜風吹過來，好像也在說：「做得很好喔。」{name}抬起頭，覺得今晚的星星，比平常更亮了一點。'
        ]
      },
      sharing: {
        label: '分享',
        titles: ['{name}的分享時間', '{place}裡甜甜的晚上', '{name}和大家的{place}之夜'],
        plots: [
          {
            problem: '{name}帶了{food}，準備當作晚上的小點心。這時候，{friend}的肚子「咕嚕」叫了一聲，有點不好意思地低下了頭。',
            attempt: '{name}看看手上的{foodShort}，心裡有一點點捨不得。這些{foodShort}，自己一個人也吃得完呀。',
            twist: '又有幾個小傢伙聞到香味，探頭探腦地靠了過來。{name}數一數，{foodShort}好像不夠每個人都分很多。',
            resolve: '{name}把{foodShort}分給每一位朋友，每個人都拿到一點點。大家坐在{spot}，一邊吃，一邊說說笑笑。{foodShort}雖然變少了，笑聲卻變多了。'
          },
          {
            problem: '風慢慢變涼了。{name}帶著一條小毯子，暖暖的、軟軟的。旁邊的{friend}和{littleOne}縮在一起，冷得輕輕發抖。',
            attempt: '{name}抱著小毯子想：如果分出去，自己會不會變冷呢？',
            twist: '一陣涼風吹過，{littleShort}打了一個小小的噴嚏：「哈啾！」',
            resolve: '{name}把小毯子攤開，說：「一起蓋吧！」三個朋友擠在毯子下面，靠得緊緊的。毯子不大，卻暖得剛剛好。'
          },
          {
            problem: '{name}帶了一個會吹出彩色泡泡的小瓶子。大家都圍過來，想吹吹看。{name}緊緊握著小瓶子：「可是，這是我的……」',
            attempt: '這時候，{name}看見{friend}期待的眼神，又看見{littleOne}踮著腳尖，往這邊偷偷看。',
            twist: '{name}先吹了一大串泡泡，然後停下來，想了一想。',
            resolve: '「我們輪流吹吧！」{name}把小瓶子遞了出去。一個吹完換下一個，滿天的泡泡在月光下飄呀飄，每一顆都映著大家的笑臉。'
          }
        ],
        glow: [
          '{name}發現，把東西分出去以後，手裡雖然少了一點，心裡卻好像多了好多好多。',
          '{friend}輕輕說：「謝謝你願意分給我們。」{name}聽了，心裡甜甜的，比吃了糖還要甜。',
          '原來和朋友在一起，快樂會變成好幾份，每一份都暖暖的。{name}把這個小發現，悄悄收進了心裡。',
          '月亮在天上看著，好像也笑了。今晚的{place}，因為大家在一起，變得特別熱鬧、特別溫暖。'
        ]
      },
      honesty: {
        label: '誠實',
        titles: ['{name}說出口的實話', '{place}的月光與實話', '{name}心裡的小燈'],
        plots: [
          {
            problem: '{name}在{spot}看到了{treasure}，在月光下閃閃發亮。{name}好喜歡，偷偷地想：「要是這是我的就好了。」',
            attempt: '這時候，{friend}急急忙忙地過來，東看看、西找找，好像在找什麼東西。',
            twist: '{name}把{treasureShort}握在手裡，心裡有兩個小小的聲音：一個說「留下來吧」，另一個說「還給人家吧」。',
            resolve: '{name}{go}到{friend}面前，打開{hands}：「你是在找這個嗎？」{friend}的眼睛一下子亮了起來：「對！這是我最珍惜的寶貝，謝謝你！」'
          },
          {
            problem: '{friend}花了好久，才用{material}做好{build}。{name}玩得太開心，一不小心，把{buildShort}撞歪了一角。',
            attempt: '{friend}剛好轉過身去，沒有看到。{name}好緊張，心想：「如果不說，是不是就沒有人知道了？」',
            twist: '{friend}回過頭來，看見{buildShort}歪了一邊，疑惑地問：「咦？怎麼會這樣呢？」',
            resolve: '{name}吸了一口氣，小聲地說：「對不起，是我不小心撞到的。」{friend}愣了一下，接著笑了：「謝謝你告訴我，我們一起把它修好吧！」兩個朋友一起動手，{buildShort}很快又站得穩穩的。'
          },
          {
            problem: '{name}和{friend}在{placeAt}玩捉迷藏。輪到{name}當鬼，要閉上眼睛數到十。數到五的時候，{name}忍不住偷偷睜開一隻眼睛，看見{friend}躲到了{spot}。',
            attempt: '數完十下，{name}一下子就找到了{friend}。{friend}驚訝地說：「哇，你好厲害，一下子就找到我了！」',
            twist: '{name}聽了，心裡卻不是很開心，好像有一顆小石頭壓在胸口。',
            resolve: '{name}紅著臉說：「其實……我剛剛偷看了。我們再玩一次，這次我不偷看。」{friend}哈哈笑著點點頭。第二次，{name}找了好久好久，可是找到的時候，笑得比剛才開心多了。'
          }
        ],
        glow: [
          '{name}覺得心裡輕輕的，像一片羽毛飄在風裡。原來說了實話以後，心會變得這麼舒服。',
          '{friend}說：「說實話需要一點點勇氣，你真的很棒。」{name}害羞地笑了，臉頰紅紅的。',
          '月光柔柔地照下來，照在{name}身上，也照進{name}心裡，乾乾淨淨、亮亮的，就像說出口的那句實話。',
          '{name}想，誠實就像一盞小燈。點亮它的時候會有點緊張，可是亮了以後，大家都看得清清楚楚，也都安心了。'
        ]
      },
      kindness: {
        label: '善良',
        titles: ['{name}的溫柔晚上', '{place}裡的小小溫暖', '{name}和一個溫柔的決定'],
        plots: [
          {
            problem: '{name}聽到一陣小小的哭聲。循著聲音找過去，原來是{little}，正縮在{spot}，看起來好難過。',
            attempt: '{name}輕輕地{go}過去，蹲下來問：「你怎麼了？需要幫忙嗎？」{littleShort}小小聲地說出了自己的煩惱。',
            twist: '可是這件事，一個人好像有點忙不過來。{name}想了想，請{friend}一起來幫忙。',
            resolve: '大家一起想辦法，你幫一點、我幫一點，最後終於{helpDone}。{littleShort}開心地說：「謝謝你們，我現在好多了！」'
          },
          {
            problem: '後來，{friend}一個人在{spot}坐了下來，望著天空發呆。原來別的朋友都回家睡覺了，{friend}覺得有點孤單。',
            attempt: '{name}{go}過去，在{friend}旁邊坐下來：「我可以陪你一下嗎？」',
            twist: '一開始，{friend}沒有說話。{name}也不急，就安安靜靜地陪在旁邊，一起聽{soundPlot}。',
            resolve: '過了一會兒，{friend}開始說起今天發生的小事情，{name}認真地聽，偶爾點點頭。說著說著，{friend}的臉上慢慢有了笑容：「有你在旁邊，真好。」'
          },
          {
            problem: '{friend}和幾個朋友正在玩傳球遊戲。{littleOne}躲在旁邊偷偷看，很想加入，卻不好意思開口。',
            attempt: '{name}注意到了{littleShort}，心想：如果是我，一定也希望有人來邀請我吧。',
            twist: '{name}{go}過去，可是{littleShort}害羞地往後退了一步。{name}停下來，笑著揮揮手，等{littleShort}準備好。',
            resolve: '「要不要一起玩？我們正好少一個人呢！」{name}說。{littleShort}的眼睛一亮，點點頭。遊戲變得更好玩了，因為多了一個新朋友。'
          }
        ],
        glow: [
          '{name}覺得胸口暖暖的，好像有人在裡面點了一個小火爐。原來對別人溫柔，自己也會變得好溫暖。',
          '{friend}說：「你注意到別人需要幫忙，這是一件很溫柔的事。」{name}聽了，輕輕地笑了。',
          '一個小小的善意，就像丟進水裡的小石子，一圈一圈地擴散開來。今晚的{place}，因為{name}，又多了一點點溫暖。',
          '{name}想，溫柔不需要很大的力氣，有時候，只是一句「你還好嗎？」就夠了。'
        ]
      },
      patience: {
        label: '耐心',
        titles: ['{name}的慢慢等', '{place}裡慢慢來的夜晚', '{name}和等一等的魔法'],
        plots: [
          {
            problem: '{friend}說，今晚{waitWhat}，不過要耐心等一等才看得到。{name}好想馬上看到，一直問：「好了嗎？還要等多久呀？」',
            attempt: '{friend}笑著說：「我們一邊等，一邊看看身邊的東西吧。」於是{name}坐在{spot}，聽{soundPlot}，數著天上的星星。',
            twist: '等了好久好久，還是什麼都沒有發生。{name}差點想放棄，可是又告訴自己：再等一下下就好。',
            resolve: '就在這時候，{waitDone}。{name}看得睜大了眼睛，連呼吸都放輕了。好險，剛剛沒有放棄呀。'
          },
          {
            problem: '{name}和{friend}想一起用{material}做{build}。{name}太心急了，一下子堆得好高好高，結果「嘩啦」一聲，全部倒了下來。',
            attempt: '{name}好沮喪，嘟著嘴說：「我做不到。」{friend}拍拍{name}：「沒關係，我們慢慢來，一次放一點點就好。」',
            twist: '這一次，{name}放得很慢很慢，每放一點，就停下來看看穩不穩。有一次差點又歪掉了，{name}趕緊輕輕扶好。',
            resolve: '一點一點、一層一層，{buildShort}終於完成了，穩穩地立在月光下。{name}看著{buildShort}，覺得比剛才倒掉的那個還要漂亮好多。'
          },
          {
            problem: '{friend}悄悄告訴{name}：「{placeAt}住著{shy}，只要安安靜靜地等，就會出來打招呼喔。」可是{name}興奮得動來動去，弄出好多聲音，{shyShort}一直沒有出來。',
            attempt: '{name}決定試試看。不說話，也不亂動，只是靜靜地坐著，聽{soundPlot}。',
            twist: '過了好一會兒，四周還是靜悄悄的。{name}有一點點想放棄，可是還是繼續安靜地等。',
            resolve: '忽然，{shyShort}從{shyFrom}輕輕探出頭來，眨了眨眼睛，一點一點地靠了過來。{name}屏住呼吸，對{shyShort}露出最溫柔的微笑。'
          }
        ],
        glow: [
          '{name}發現，有些美好的東西，就是要慢慢等，才會一點一點地出現。',
          '{friend}說：「慢慢來，比較快。」{name}想了想，覺得這句話好像有點奇怪，又好像很有道理，忍不住笑了。',
          '等待的時候，心裡癢癢的、急急的。可是等到了以後，那份開心好像也被放大了好多倍。',
          '{name}想，耐心就像在心裡種一顆小種子，不用急，每天給它一點點時間，它就會自己慢慢長大。'
        ]
      },
      gratitude: {
        label: '感恩',
        titles: ['{name}的一聲謝謝', '{place}裡的謝謝之夜', '{name}和溫暖的謝謝'],
        plots: [
          {
            problem: '{name}玩得太開心了，一抬頭才發現，四周的路看起來都好陌生。{name}有點慌，不知道該往哪裡走。',
            attempt: '就在這時候，{friend}過來了：「別擔心，我認得路，我帶你走。」',
            twist: '{friend}帶著{name}繞過{obstacle}，一路上輕聲提醒：「這裡要小心喔。」',
            resolve: '回到熟悉的{path}，{name}轉過身，認真地對{friend}說：「謝謝你帶我回來。」{friend}笑瞇瞇地說：「不客氣，能幫上忙，我也很開心。」'
          },
          {
            problem: '{name}今天有點不開心，因為白天想做的事情都沒有做成。{name}嘟著嘴，坐在{spot}，一句話也不想說。',
            attempt: '{friend}在旁邊坐下來，說：「我們來玩個遊戲好不好？找找看，今天有哪些讓你覺得幸福的小事情。」',
            twist: '{name}想了好久，才小聲地說：「嗯……今天的晚風很舒服。」說出第一件以後，第二件、第三件好像就自己跑出來了。',
            resolve: '{name}和{friend}一起數：晚風好舒服、月亮好圓，還有，今晚能在{place}遇見彼此。數著數著，{name}的嘴角慢慢翹了起來，心裡也亮了起來。'
          },
          {
            problem: '{name}發現，{path}總是平平整整的，連一顆絆腳的小石頭也沒有。原來，是{friend}每天晚上都早早出門，悄悄地把路整理好，讓大家走起來不會跌倒。',
            attempt: '可是，好像從來沒有人跟{friend}說過謝謝。{name}想：我可以做些什麼呢？',
            twist: '{name}想了又想，決定畫一張謝謝卡。卡片上有{friend}、一條長長的路，旁邊還畫了好多好多星星。',
            resolve: '{name}把親手畫的謝謝卡送給{friend}：「謝謝你每天幫大家整理小路。」{friend}愣了一下，接著笑得好開心：「原來有人注意到了，心裡好溫暖呀。」'
          }
        ],
        glow: [
          '{name}發現，說一聲「謝謝」，好像能讓兩顆心同時亮起來。',
          '{friend}說：「聽到你說謝謝，我覺得所有的辛苦都值得了。」{name}點點頭，把這句話放進了心裡。',
          '{name}抬頭看看月亮，再看看身邊的朋友，在心裡輕輕地說：謝謝今天，謝謝大家，謝謝這個溫柔的晚上。',
          '原來身邊有好多好多值得感謝的事，只要停下來看一看，就會發現，它們一直都在。'
        ]
      }
    }
  };

  // =================================================================
  // English (written separately, not a translation)
  // =================================================================
  var en = {
    defaultName: 'Mia',
    lengths: {
      short: { label: 'Short (5 paragraphs)' },
      medium: { label: 'Medium (8 paragraphs)' },
      long: { label: 'Long (12 paragraphs)' }
    },

    types: {
      child: {
        label: 'Child',
        kinds: ['child'],
        kindIds: KIND_IDS.child,
        intro: [
          '{name} was a cheerful little child with a pocket full of questions.',
          '{name} was a curious child whose eyes sparkled whenever anyone said the word "adventure."',
          '{name} was a small child who hummed while walking and loved a good bedtime story.'
        ],
        goes: 'walked with small, happy steps',
        go: 'walked',
        hands: 'small hands',
        sleepPose: 'pulled the blanket up to their chin and closed their eyes'
      },
      animal: {
        label: 'Little animal',
        kinds: ['bunny', 'hedgehog', 'fox cub', 'bear cub', 'raccoon'],
        kindIds: KIND_IDS.animal,
        intro: [
          '{name} was a curious {kind} with a twitchy nose.',
          '{name} was a round little {kind} who loved rolling in the soft grass.',
          '{name} was a small {kind} with ears so sharp they could hear a leaf land.'
        ],
        goes: 'hopped and scampered',
        go: 'scampered',
        hands: 'little paws',
        sleepPose: 'curled up into a cozy ball and closed their eyes'
      },
      robot: {
        label: 'Robot',
        kinds: ['robot'],
        kindIds: KIND_IDS.robot,
        intro: [
          '{name} was a round little robot with a warm, glowing light in their chest.',
          '{name} was a little robot made of tiny bolts and a great deal of curiosity, and went softly clink-clink with every step.',
          '{name} was a small robot with a springy antenna that spun in circles whenever {name} felt happy.'
        ],
        goes: 'whirred and rolled',
        go: 'rolled',
        hands: 'metal hands',
        sleepPose: 'dimmed their chest light to sleepy mode and closed their eyes'
      },
      cloud: {
        label: 'Little cloud',
        kinds: ['cloud'],
        kindIds: KIND_IDS.cloud,
        intro: [
          '{name} was a soft little cloud who could float up high or drift down low.',
          '{name} was a plump white cloud who felt like a freshly washed pillow.',
          '{name} was a dreamy little cloud who liked changing shapes to make friends giggle.'
        ],
        goes: 'drifted gently',
        go: 'drifted',
        hands: 'puffy cloud hands',
        sleepPose: 'fluffed into a soft pillow shape and closed their eyes'
      },
      star: {
        label: 'Little star',
        kinds: ['star'],
        kindIds: KIND_IDS.star,
        intro: [
          '{name} was a tiny star who blinked and twinkled like a little night-light.',
          '{name} was a little star who had slipped down from the sky to play, and everything nearby glowed a bit brighter.',
          '{name} was a small star whose smile shimmered with pale gold light.'
        ],
        goes: 'twinkled and floated',
        go: 'floated',
        hands: 'glowing star hands',
        sleepPose: 'dimmed their glow to a soft, low shimmer and closed their eyes'
      }
    },

    places: {
      forest: {
        label: 'Forest',
        place: 'the forest', placeBare: 'forest', placeIn: 'in the forest',
        path: 'the mossy path', spotAt: 'under the old oak tree',
        obstacle: 'a wobbly little wooden bridge', obstacleShort: 'the bridge',
        dark: 'a dark hollow inside an old tree',
        little: 'a lost little squirrel', littleShort: 'the little squirrel', littleOne: 'a little squirrel',
        helpDone: 'carried the little squirrel home to its nest in the tall pine',
        food: [['a small basket of wild berries', 'the berries'], ['a handful of sweet pine nuts', 'the pine nuts']],
        treasure: [['a shiny blue pebble', 'the pebble'], ['a beautiful golden feather', 'the feather']],
        waitWhat: 'a moonflower that only blooms at night would open',
        waitDone: 'the moonflower slowly unfolded, petal by petal, glowing a soft silver',
        build: 'a tiny twig cabin', buildShort: 'the twig cabin', material: 'twigs',
        shy: 'a shy little deer', shyShort: 'the little deer', shyFrom: 'from behind a birch tree',
        bed: 'on a soft bed of moss under the old oak tree',
        sights: [
          'Moonlight hung from the high branches like long silver ribbons.',
          'Fallen leaves covered the ground and rustled underfoot, as if they were sharing secrets.',
          'Far off in the grass, tiny glowing specks drifted here and there.',
          'The tall trees stood straight and still, like guards keeping watch over sleeping animals.'
        ],
        sounds: ['an owl calling softly from a high branch', 'a little stream giggling over the stones', 'the wind whispering through the leaves'],
        friends: [
          ['the lantern firefly', 'a firefly carrying a tiny lantern'],
          ['Old Tortoise', 'a slow old tortoise with moss growing on its shell'],
          ['Auntie Woodpecker', 'a woodpecker who loved to hum']
        ]
      },
      beach: {
        label: 'Seashore',
        place: 'the seashore', placeBare: 'seashore', placeIn: 'by the sea',
        path: 'the soft, sandy shore', spotAt: 'beside the tall rock by the water',
        obstacle: 'a row of slippery rocks', obstacleShort: 'the rocks',
        dark: 'a quiet sea cave',
        little: 'a little hermit crab who could not find a new home', littleShort: 'the little hermit crab', littleOne: 'a little hermit crab',
        helpDone: 'found the little hermit crab a new shell that fit just right',
        food: [['a bag of crunchy seaweed crackers', 'the crackers'], ['a bunch of sweet grapes', 'the grapes']],
        treasure: [['a pink spiral seashell', 'the seashell'], ['a smooth piece of blue sea glass', 'the sea glass']],
        waitWhat: 'tiny tide pools would appear on the sand when the tide went out',
        waitDone: 'the tide slid quietly away, and little tide pools appeared, each one holding a sleepy fish or two',
        build: 'a sandcastle', buildShort: 'the sandcastle', material: 'wet sand',
        shy: 'a shy baby sea turtle', shyShort: 'the baby sea turtle', shyFrom: 'from the edge of the waves',
        bed: 'inside a big seashell that rocked like a cradle',
        sights: [
          'The waves rolled in and out, gentle and slow, as if the sea were breathing.',
          'Moonlight laid a shining silver road across the water.',
          'Tiny shells glittered in the sand like scattered buttons.',
          'Far away, a lighthouse blinked its gentle light, on and off, as if saying good night.'
        ],
        sounds: ['the waves swishing against the shore', 'a seagull murmuring in its sleep', 'the wind humming over the dunes'],
        friends: [
          ['Grandpa Starfish', 'a starfish who loved blowing bubbles'],
          ['the little dolphin', 'a little dolphin who sang soft songs'],
          ['Old Gull', 'an old seagull who collected shells']
        ]
      },
      space: {
        label: 'Outer space',
        place: 'outer space', placeBare: 'outer space', placeIn: 'out in space',
        path: 'the twinkling star trail', spotAt: 'on the curve of the crescent moon',
        obstacle: 'a sparkly bridge made of stars', obstacleShort: 'the star bridge',
        dark: 'the shadowy side of the moon',
        little: 'a little shooting star who had fallen behind', littleShort: 'the little shooting star', littleOne: 'a little shooting star',
        helpDone: 'guided the little shooting star back to its sparkly friends',
        food: [['a bag of glowing star candies', 'the star candies'], ['a fluffy moon-shaped muffin', 'the muffin']],
        treasure: [['a tiny silver comet stone', 'the comet stone'], ['a little jar of glittering stardust', 'the stardust jar']],
        waitWhat: 'there would be a little meteor shower',
        waitDone: 'one, two, three silver streaks drew soft lines across the sky, and the meteor shower began',
        build: 'a stardust tower', buildShort: 'the stardust tower', material: 'bright bits of stardust',
        shy: 'a shy little comet', shyShort: 'the little comet', shyFrom: 'from behind the moon',
        bed: 'in a fluffy cloud of stardust, soft as a quilt',
        sights: [
          'Planets bobbed by like giant, colorful balloons.',
          'Stars glittered everywhere, near and far, like sugar spilled on dark blue velvet.',
          'A soft purple cloud of stardust went sailing past, like cotton candy.',
          'Far below, the Earth glowed blue and green, like a marble having a nap.'
        ],
        sounds: ['the stars humming a faint, tinkly tune', 'the gentle whoosh of a passing comet', 'a far-off nebula rustling softly'],
        friends: [
          ['Grandma Comet', 'a comet who wore a round hat'],
          ['the little satellite', 'a slightly forgetful little satellite'],
          ['the star mail carrier', 'a mail carrier who delivered letters between the stars']
        ]
      },
      village: {
        label: 'Mountain village',
        place: 'the mountain village', placeBare: 'mountain village', placeIn: 'in the mountain village',
        path: 'the winding stone lane', spotAt: 'under the big old tree by the village gate',
        obstacle: 'a long, steep flight of stone steps', obstacleShort: 'the steps',
        dark: 'the shadowy corner behind the old barn',
        little: 'a lamb who had wandered away from the flock', littleShort: 'the little lamb', littleOne: 'a little lamb',
        helpDone: 'helped the little lamb find its mother',
        food: [['a few warm roasted sweet potatoes', 'the sweet potatoes'], ['a jar of honey cookies', 'the honey cookies']],
        treasure: [['a little brass bell', 'the bell'], ['a hand-knitted red scarf', 'the scarf']],
        waitWhat: 'the moon would rise over the mountain and light up the whole village',
        waitDone: 'the round moon peeked over the mountain, and the rooftops, lanes and rice fields were all brushed with silver',
        build: 'a little stone tower', buildShort: 'the stone tower', material: 'smooth river stones',
        shy: 'a shy little frog', shyShort: 'the little frog', shyFrom: 'from the grass by the rice field',
        bed: 'in a warm little bed beside the cottage window',
        sights: [
          'Little houses sat along the hillside, their windows glowing warm and yellow.',
          'The rice fields shimmered under the moon like smooth silver mirrors.',
          'Wisps of smoke curled up from the chimneys, still smelling of supper.',
          'The mountains stood all around like big, sleepy giants keeping watch.'
        ],
        sounds: ['frogs singing in the rice fields', 'a wind chime tinkling on a porch', 'a far-off dog giving one last sleepy woof'],
        friends: [
          ['Grandma Goat', 'a goat who made the best warm tea'],
          ['Big Yellow Dog', 'a cheerful dog whose tail never stopped wagging'],
          ['the bell-ringing squirrel', 'an old squirrel who rang the village bell each evening']
        ]
      },
      garden: {
        label: 'Garden',
        place: 'the garden', placeBare: 'garden', placeIn: 'in the garden',
        path: 'the pebbly garden path', spotAt: 'beside the rose bushes',
        obstacle: 'a row of stepping stones across the little pond', obstacleShort: 'the stepping stones',
        dark: 'the dark space under the big pumpkin leaves',
        little: 'a little ladybug whose wings were too wet with dew to fly', littleShort: 'the little ladybug', littleOne: 'a little ladybug',
        helpDone: "dried the little ladybug's wings with soft flower petals",
        food: [['a little box of red strawberries', 'the strawberries'], ['a few slices of honey cake', 'the honey cake']],
        treasure: [['a necklace of dewdrops that shone like pearls', 'the dewdrop necklace'], ['a tiny silver key', 'the silver key']],
        waitWhat: 'the plump flower bud would bloom',
        waitDone: 'the plump bud gave a little shiver, and one, two, three petals opened, filling the whole garden with a sweet smell',
        build: 'a leafy summerhouse', buildShort: 'the leafy summerhouse', material: 'twigs and leaves',
        shy: 'a shy little field mouse', shyShort: 'the little field mouse', shyFrom: 'from under the flowers',
        bed: 'on a big, soft leaf in a corner of the garden',
        sights: [
          'The flowers had folded their petals, like little lanterns fast asleep.',
          'Dewdrops hung from the tips of the leaves, twinkling in the moonlight.',
          'Small white night flowers gave off a sweet scent, and the whole garden smelled lovely.',
          'Water lilies floated quietly on the pond like tiny boats.'
        ],
        sounds: ['crickets playing their tiny fiddles in the grass', 'a frog plopping into the pond', 'the breeze rustling through the flower beds'],
        friends: [
          ['Sister Sunflower', 'a sunflower who liked to whisper'],
          ['Auntie Bee', 'a bee who had been busy all day and was just heading home'],
          ['Little Snail', 'a little snail who took everything slowly']
        ]
      },
      snow: {
        label: 'Snowy hills',
        place: 'the snowy hills', placeBare: 'snowy hills', placeIn: 'out on the snowy hills',
        path: 'the soft white snow trail', spotAt: 'by the frozen pond',
        obstacle: 'a long, slippery snow slope', obstacleShort: 'the slope',
        dark: 'a deep snow cave',
        little: 'a little sparrow shivering in the cold', littleShort: 'the little sparrow', littleOne: 'a little sparrow',
        helpDone: 'kept the little sparrow snug and warm between them',
        food: [['a bag of warm roasted chestnuts', 'the chestnuts'], ['a tin of cinnamon cookies', 'the cinnamon cookies']],
        treasure: [['a fuzzy white mitten', 'the mitten'], ['an ice crystal as clear as rock candy', 'the ice crystal']],
        waitWhat: 'ribbons of light would appear in the sky',
        waitDone: 'soft green and purple ribbons of light began to glow across the sky, as if someone were waving streamers up there',
        build: 'a little snow castle', buildShort: 'the snow castle', material: 'snow bricks',
        shy: 'a shy baby seal', shyShort: 'the baby seal', shyFrom: 'from behind a snowdrift',
        bed: 'on a thick, fluffy blanket inside a little snow house',
        sights: [
          'Snowflakes floated down one by one, like the sky was sprinkling sugar.',
          'The snowy hills glowed white under the moon, as if covered in tiny stars.',
          'Pine trees wore fluffy snow hats and stood quietly together.',
          'Every breath turned into a little white cloud that slowly floated away.'
        ],
        sounds: ['snow sifting softly onto the pine branches', 'the crunch, crunch of snow underfoot', 'the wind whooshing over the hills'],
        friends: [
          ['Mr. Snowman', 'a snowman wearing a red scarf'],
          ['Grandpa Penguin', 'a penguin in a knitted hat'],
          ['Mama Polar Bear', 'a big, gentle polar bear']
        ]
      }
    },

    frames: {
      opening: [
        'The stars were blinking hello. {intro} Tonight, {name} wanted to visit {place} to see how it looked after dark.',
        '{intro} After supper and a warm bath, {name} looked out at the moon and thought, "I wonder what {place} is like tonight."',
        'Just as the moon climbed into the sky, a little adventure began. {intro} "One small walk {placeIn} before bed," {name} whispered.',
        'It was a quiet, gentle evening. {intro} A soft breeze drifted by, as if it were inviting {name} to {place}.',
        'The sky turned a deep, sleepy blue. {intro} {name} had a small plan for the evening: one little visit to {place} before bedtime.',
        'This story happened once upon a time, or maybe just last night. {intro} That evening, the night breeze whispered, "Come and see {place}."'
      ],
      setting: [
        '{name} {goes} along {path}, breathing in the cool night air. {sight}',
        '{Place} was quiet and still tonight. {sight} Listening closely, {name} could just make out {sound}.',
        'As soon as {name} arrived, a little "wow" slipped out. {sight}',
        'Moonlight lay over {place} like a thin silver blanket. {sight} Somewhere close by, {name} could hear {sound}.',
        '{name} {goes} along {path}, looking this way and that. {sight}'
      ],
      meet: [
        '{SpotAt}, {name} met {friendIntro}. "Good evening, {name}!" {friend} said with a smile. "Welcome to {place}."',
        '"Hello there!" called a friendly voice. {name} turned around and saw {friendIntro}. {Friend} said that tonight was a perfect night for a stroll.',
        'While {name} was gazing around, {friendIntro} came over to say hello. "Shall we take a little walk together?" asked {friend}.',
        'Before long, {name} bumped into an old friend: {friendIntro}. Whenever {name} and {friend} met, they always had plenty to talk about.',
        'Lots of friends were awake at night {placeIn}, and one of the kindest was {friendIntro}. {Friend} spotted {name} right away and waved hello.'
      ],
      wander: [
        '{name} and {friend} strolled along side by side, chatting about supper, and about what they might do tomorrow. {sight2}',
        'As they went along, {name} found one little surprise after another. {sight2}',
        'All along the way, {name} could hear {sound2}. It sounded like a lullaby made just for tonight.',
        '{name} slowed down, just like {friend}, and took a careful look at every corner of {place}. {sight2}',
        '{Friend} showed {name} a favorite spot. "I come here whenever I want to feel calm," {friend} said. {sight2}'
      ],
      homeward: [
        'It was getting late. {Friend} gave a tiny yawn, and {name} rubbed their eyes. "Time to head home to bed," {name} said.',
        'The moon had climbed higher now. {name} and {friend} waved good night and promised to play again soon.',
        'All the way home, {name} hummed a sleepy little tune. {sight3}',
        '{Friend} went with {name} to the end of {path} and said softly, "Good night. Sweet dreams." "Good night," {name} whispered back. "Thank you for tonight."'
      ],
      winddown: [
        'The breeze grew softer and softer, and every sound grew quieter. Slowly, slowly, {place} began to fall asleep.',
        "{name}'s eyelids felt heavier and heavier, like two little leaves drifting gently down.",
        'One by one, the stars blinked, as if to say, "Good night, good night." And {name} whispered back, "Good night."',
        '{name} lay {bed}, looking up at the moon. It was round and bright and kind, and it seemed to be gently rocking {name} to sleep.',
        'Everything was hushed. There was only the sound of slow, gentle breathing. Breathe in… and out… in… and out…'
      ],
      closing: [
        '{name} snuggled down {bed}. Then {name} {sleepPose}. The moon glowed gently, and the stars twinkled. Good night, {name}. Good night, {placeBare}. Good night…',
        'The night grew deep and still. {name} lay {bed}, thinking about the little adventure. Then {name} {sleepPose}. The wind hushed, and the dreams came drifting in. Slowly… slowly… {name} fell asleep.',
        "{name} gave a great big yawn and {sleepPose}. And that's where tonight's story ends. Now it's your turn: snuggle in, take a slow breath in, and let it gently out. Good night, and sweet dreams.",
        'Moonlight spread over {place} like a silver quilt, and over {name}, too. {name} {sleepPose}. Shh… {name} was fast asleep. Now you can drift off too, slowly, slowly.',
        '{name} wriggled into the comfiest spot {bed}, then {sleepPose}. The stars lowered their voices, and the wind tiptoed by. Good night, dear little {kind}. Good night, dear you.',
        "{Place} had been so beautiful tonight, and {name}'s dreams were sure to be sweet ones. {name} {sleepPose}, breathing slow and deep. One… two… three… good night."
      ]
    },

    morals: {
      courage: {
        label: 'Courage',
        titles: ['{name} and the Brave Little Step', "{name}'s Thumpy, Brave Heart", 'A Brave Night {placeIn}'],
        plots: [
          {
            problem: "A little farther on, {name} came to {obstacle}. {Friend} was already waiting on the other side, waving. {name}'s heart went thump, thump, thump, and {name} stopped right where they were.",
            attempt: '{name} took a deep breath in, and let it slowly out. "I can take just one small step," {name} said quietly.',
            twist: 'Halfway there, {name} peeked down and felt that thumpy feeling again. So {name} stopped, closed their eyes, and counted: one, two, three.',
            resolve: 'Step by step, {name} kept going, all the way to the far end of {obstacleShort}. "You did it!" cheered {friend}. {name} laughed, surprised at how far small steps could go.'
          },
          {
            problem: 'From {dark} came a tiny sound: "Oo… oo…" {name} felt a little shiver. What could be in there, where it was so dark?',
            attempt: '{name} squeezed their {hands} together and leaned a little closer. "Hello? Is someone there?" {name} asked in a small voice.',
            twist: 'For a moment, everything was silent. Then the sound came again: "Oo…" {name} gathered up every bit of courage and moved one step closer.',
            resolve: 'It was {little}, hiding inside because it was too dark to find the way out. "Don\'t be scared. I\'ll stay with you," {name} said gently. Together, they came out into the warm moonlight.'
          },
          {
            problem: "{Friend} asked if anyone would like to sing a song for the moon tonight. {name} really wanted to try, but the words got stuck, and {name}'s cheeks felt warm.",
            attempt: '{name} looked over at {friend}, who gave a small nod and a twinkly wink, as if to say, "Go on, you can try."',
            twist: 'When {name} sang the first line, the voice that came out was tiny and wobbly, like a leaf trembling in the wind.',
            resolve: 'But little by little, the song grew steadier. When it was over, {friend} and all the small night creatures {placeIn} clapped softly. {name} felt a happy glow, warm from the inside out.'
          }
        ],
        glow: [
          "On the way back, {name} felt as if a small lamp had been lit inside. Being brave didn't have to be big or loud. Sometimes it was just one more gentle step.",
          '"It\'s okay for your heart to beat fast when you\'re scared," said {friend}. "You tried anyway, and that\'s wonderful." {name} smiled so wide that both eyes crinkled.',
          '{name} felt the thump-thump inside slowly settle down. Next time something feels scary, {name} thought, I will take a breath first, and then one small step.',
          'A night breeze swept by, as if whispering, "Well done." {name} looked up, and the stars seemed a tiny bit brighter than before.'
        ]
      },
      sharing: {
        label: 'Sharing',
        titles: ['{name} Shares the Night', 'A Cozy Night for Everyone', '{name} and the Sharing Night'],
        plots: [
          {
            problem: "{name} had brought {food} as a little evening snack. Just then, {friend}'s tummy gave a loud rumble, and {friend} looked down, a bit embarrassed.",
            attempt: '{name} looked at {foodShort} and felt a small tug inside. It would be easy to eat everything all alone.',
            twist: 'Then a few more little creatures sniffed the air and peeked over. {name} counted everyone. There did not seem to be quite enough for big helpings.',
            resolve: 'So {name} shared {foodShort} with everyone, a little bit each. They all sat together {spotAt}, nibbling and giggling. The snack got smaller, but somehow the laughter got bigger.'
          },
          {
            problem: 'A chilly breeze started to blow. {name} had a cozy little blanket, warm and soft. Nearby, {friend} and {littleOne} were huddled together, shivering a little.',
            attempt: '{name} hugged the blanket tight and wondered, If I share it, will I get cold?',
            twist: 'Another cool breeze swept by, and {littleShort} let out a tiny sneeze: "Achoo!"',
            resolve: '{name} spread the blanket wide. "Let\'s all share it!" The three friends squeezed in close underneath. The blanket was not very big, but it was just warm enough for everyone.'
          },
          {
            problem: '{name} had brought a little bottle that blew rainbow bubbles. Soon everyone gathered around, hoping for a turn. {name} held the bottle tight. "But it\'s mine…"',
            attempt: 'Then {name} saw how hopeful {friend} looked, and noticed {littleOne} standing on tiptoe to see.',
            twist: '{name} blew one long string of bubbles, then stopped to think for a moment.',
            resolve: '"Let\'s take turns!" said {name}, holding out the bottle. One by one, everyone had a go, and soon the air was full of bubbles floating in the moonlight, each one holding tiny reflections of smiling faces.'
          }
        ],
        glow: [
          '{name} noticed something surprising: after sharing, there was a little less in their {hands}, but a lot more in their heart.',
          '"Thank you for sharing with us," {friend} said softly. It made {name} feel sweet inside, sweeter than any treat.',
          'Happiness shared with friends seemed to split into many pieces, and every piece was warm. {name} tucked this little discovery away to keep.',
          'Up in the sky, the moon seemed to be smiling too. Because everyone was together, {place} felt extra cozy tonight.'
        ]
      },
      honesty: {
        label: 'Honesty',
        titles: ['{name} and the Truth-Telling Moon', "{name}'s Little Lamp of Truth", 'A True Night {placeIn}'],
        plots: [
          {
            problem: '{SpotAt}, {name} spotted {treasure} glinting in the moonlight. It was so lovely. "I wish it were mine," {name} thought.',
            attempt: 'Just then, {friend} hurried over, looking here and there, as if searching for something.',
            twist: '{name} held {treasureShort} tight. Two little voices spoke up inside: one whispered, "Keep it," and the other said, "Give it back."',
            resolve: '{name} {go} over to {friend} and opened their {hands}. "Is this what you\'re looking for?" {Friend} lit up. "Yes! That\'s my special treasure. Thank you so much!"'
          },
          {
            problem: '{Friend} had spent a long time building {build} out of {material}. But {name} was zooming about so fast that, oops, one corner of {buildShort} got knocked crooked.',
            attempt: "{Friend} had turned away and didn't see what happened. {name}'s tummy felt fluttery. If I don't say anything, maybe no one will know…",
            twist: 'Then {friend} turned back and noticed. "Oh? What happened here?"',
            resolve: '{name} took a breath and said in a small voice, "I\'m sorry. I bumped it by accident." {Friend} looked surprised, and then smiled. "Thank you for telling me. Let\'s fix it together!" Working side by side, they soon had {buildShort} standing tall again.'
          },
          {
            problem: "{name} and {friend} played hide-and-seek {placeIn}. When it was {name}'s turn to count to ten, {name} peeked at number five and saw {friend} hiding {spotAt}.",
            attempt: 'After counting to ten, {name} found {friend} right away. "Wow! You found me so fast!" said {friend}.',
            twist: "But {name} didn't feel happy at all. It was as if a small stone were sitting on {name}'s chest.",
            resolve: '{name}\'s cheeks turned pink. "Actually… I peeked. Let\'s play again, and this time I won\'t." {Friend} laughed and nodded. The second time, it took {name} a long, long time to find {friend}, but the smile at the end was much, much bigger.'
          }
        ],
        glow: [
          '{name} felt light inside, like a feather drifting on the breeze. Telling the truth had made that heavy feeling float away.',
          '"Telling the truth takes a little bit of courage," said {friend}. "You did great." {name} smiled shyly, cheeks glowing pink.',
          'The moonlight shone down softly on {name}, clear and bright, just like the true words {name} had spoken.',
          '{name} thought that honesty was like a small lamp. Switching it on could feel a little scary, but once it was glowing, everyone could see clearly and feel safe.'
        ]
      },
      kindness: {
        label: 'Kindness',
        titles: ['{name} and the Gentle Night', 'A Warm Little Kindness', "{name}'s Kind Heart {placeIn}"],
        plots: [
          {
            problem: '{name} heard a tiny sniffle. Following the sound, {name} found {little}, curled up {spotAt} and looking very sad.',
            attempt: '{name} {go} over softly and asked, "Are you okay? Can I help?" In a tiny voice, {littleShort} explained what was wrong.',
            twist: "It wasn't an easy problem to fix alone. {name} thought for a moment, then asked {friend} to help, too.",
            resolve: 'Together they thought and tried, until at last they {helpDone}. "Thank you," said {littleShort}. "I feel so much better now!"'
          },
          {
            problem: 'A little later, {friend} sat down alone {spotAt}, staring up at the sky. All the other night friends had gone home to bed, and {friend} felt a little lonely.',
            attempt: '{name} {go} over and settled down nearby. "May I keep you company for a while?"',
            twist: "At first, {friend} didn't say anything. {name} didn't hurry. The two of them simply sat quietly together, listening to {soundPlot}.",
            resolve: 'After a while, {friend} began to talk about the little things that had happened that day, and {name} listened carefully, nodding now and then. Bit by bit, a smile appeared. "It\'s so nice having you here," said {friend}.'
          },
          {
            problem: '{Friend} and a few other night creatures were playing a game of catch. {LittleOne} was watching from the side, wanting to join in but feeling too shy to ask.',
            attempt: "{name} noticed {littleShort} and thought, If I were feeling shy, I'd hope someone would ask me to play.",
            twist: '{name} {go} over, but {littleShort} shyly took a step back. So {name} stopped, smiled, and gave a little wave, waiting until {littleShort} felt ready.',
            resolve: '"Would you like to play with us? We need one more!" said {name}. {LittleShort} brightened and nodded, and soon the game was even more fun, because now there was a brand-new friend.'
          }
        ],
        glow: [
          '{name} felt warm all over, as if a tiny fireplace were glowing inside. Being kind to someone else, it turned out, could make your own heart feel lighter, too.',
          '"You noticed someone needed help," said {friend}. "That was a very kind thing to do." {name} smiled a small, soft smile.',
          'A little kindness is like a pebble dropped into a pond: the ripples spread out, wider and wider. Tonight, {place} was a little warmer because of {name}.',
          '{name} thought that being kind didn\'t take great strength. Sometimes all it took was asking, "Are you okay?"'
        ]
      },
      patience: {
        label: 'Patience',
        titles: ['{name} Waits for Something Wonderful', 'Slowly, Slowly {placeIn}', '{name} and the Patient Night'],
        plots: [
          {
            problem: '{Friend} said that tonight {waitWhat}, but it would take some patient waiting. {name} wanted to see it right now! "Is it time yet? How much longer?"',
            attempt: '{Friend} chuckled. "While we wait, let\'s notice what\'s around us." So {name} settled down {spotAt}, listening to {soundPlot} and counting the stars.',
            twist: 'They waited, and waited, and still nothing happened. {name} almost wanted to give up, but whispered, "Just a little bit longer."',
            resolve: "And then, {waitDone}. {name}'s eyes grew wide, and {name} hardly dared to breathe. It was worth every moment of waiting."
          },
          {
            problem: '{name} and {friend} wanted to build {build} out of {material}. {name} was in such a hurry, piling everything higher and higher, until, whoosh, it all tumbled down.',
            attempt: '"I can\'t do it," {name} sighed. {Friend} gave {name} a gentle pat. "That\'s all right. Let\'s go slowly, one little piece at a time."',
            twist: 'This time, {name} went very, very slowly, checking after each piece to make sure it was steady. Once it almost tipped, but {name} caught it just in time.',
            resolve: 'Piece by piece and layer by layer, {buildShort} was finally finished, standing proud in the moonlight. To {name}, it looked even more wonderful than the one that had fallen.'
          },
          {
            problem: '"There\'s {shy} who lives {placeIn}," {friend} whispered. "If we wait very quietly, it might come out to say hello." But {name} was so excited, wiggling and fidgeting, that {shyShort} stayed hidden.',
            attempt: '{name} decided to try. No talking, no wiggling, just sitting still and listening to {soundPlot}.',
            twist: 'A long while passed, and everything stayed quiet. {name} felt like giving up, just a tiny bit, but kept waiting calmly.',
            resolve: 'Suddenly, {shyShort} peeked out {shyFrom}, blinked, and came closer, little by little. {name} held their breath and gave {shyShort} the gentlest smile.'
          }
        ],
        glow: [
          '{name} learned that some lovely things cannot be hurried. They appear little by little, for anyone willing to wait.',
          '"Going slowly can be the quickest way," said {friend}. {name} thought that sounded a little funny, but also a little bit true, and giggled.',
          'Waiting had felt itchy and wiggly. But once the waiting was over, the happiness felt many times bigger.',
          '{name} thought patience was like planting a tiny seed in your heart. There is no need to rush it. Give it a little time each day, and it grows all on its own.'
        ]
      },
      gratitude: {
        label: 'Gratitude',
        titles: ['{name} Says Thank You', 'A Thank-You Night {placeIn}', '{name} and the Grateful Moon'],
        plots: [
          {
            problem: '{name} was having so much fun that, when {name} finally looked up, nothing looked familiar anymore. {name} felt a flutter of worry. Which way was home?',
            attempt: 'Just then, {friend} appeared. "Don\'t worry, I know the way. Follow me."',
            twist: '{Friend} led {name} around {obstacle}, saying gently, "Careful here," and pointing out the safest places to step.',
            resolve: 'When they reached {path} again, {name} turned and said, "Thank you for bringing me back." {Friend} smiled warmly. "You\'re welcome. I\'m glad I could help."'
          },
          {
            problem: '{name} felt a bit grumpy tonight. Nothing earlier in the day had gone quite right. So {name} sat {spotAt}, pouting, not wanting to talk.',
            attempt: '{Friend} sat down nearby. "Let\'s play a game. Can you think of three happy little things from today?"',
            twist: '{name} thought for a long time. "Well… the night breeze feels nice." Once the first one was said, the second and third seemed to come along all by themselves.',
            resolve: "Together, {name} and {friend} counted: the breeze was soft, the moon was round, and best of all, they had found each other {placeIn} tonight. Little by little, a smile crept onto {name}'s face."
          },
          {
            problem: '{name} noticed that {path} was always smooth and tidy, without a single stone to trip over. It turned out that {friend} went out early every evening to tidy it quietly, so everyone could walk safely.',
            attempt: 'But it seemed no one had ever said thank you. {name} wondered, What could I do?',
            twist: '{name} thought and thought, and decided to make a thank-you card, with a drawing of {friend}, a long winding path, and lots of little stars.',
            resolve: '{name} gave {friend} the handmade thank-you card. "Thank you for looking after the path for all of us." {Friend} blinked in surprise, then beamed. "Someone noticed! That makes me feel so warm."'
          }
        ],
        glow: [
          '{name} discovered that saying "thank you" could make two hearts light up at the very same time.',
          '"Hearing your thank-you makes all my hard work feel worth it," said {friend}. {name} nodded and tucked those words away.',
          '{name} looked up at the moon and around at the friends nearby, and whispered: thank you, today. Thank you, everyone. Thank you, gentle night.',
          'There were so many things to be thankful for. When {name} slowed down to look, it turned out they had been there all along.'
        ]
      }
    }
  };

  return {
    STRUCTURE: STRUCTURE,
    ORDER: ORDER,
    KIND_IDS: KIND_IDS,
    LANGS: ['zh-TW', 'en'],
    'zh-TW': zh,
    en: en
  };
});
