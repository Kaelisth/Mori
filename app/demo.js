// Timed reading cards for the instrumental preview library.
const tracks=[
 ['つよがるガール','ほっぷまる。',2024,'#d25e8a',0,53.27,'つよがるガール'],
 ['視界の隅 光る音（新川崎仮録り）','トゲナシノアトリエ',2024,'#dfcbc1',-1,53.104,'光る音'],
 ['四季ノ月','MIMI 風景',2024,'#6c7b97',-2,300.08,'四季ノ唄'],
 ['雑踏、僕らの街','トゲナシノアトリエ',2024,'#e2d68e',1,46.488,'雑踏、僕らの街'],
 ['カタオモイ - From THE FIRST TAKE','Ame',2022,'#a7c3d1',2,51.697,'カタオモイ'],
 ['おもかげ (produced by Yuu)', 'miel, Alice & 星',2021,'#b99d8b',3,50.742,'おもかげ'],
 ['Sweet but Psycho (Acoustic)','Ava Mai',2018,'#4d4e50',4,51.815,'Velvet Drive'],
 ['The Dark Side of the Moon','Polar Flora',1973,'#58573c',5,53.521,'Lunar Lines'],
 ['放課バンド','結束アパート',0,'#b8737c',6,47.926,'青い夏'],
 ['星座になれたらいいな','トゲナシノアトリエ',0,'#aeb66a',7,48.941,'星のかけら'],
 ['Through The Wire','West Park, K. Hana',0,'#73513f',8,221.08,'Through The Wire'],
 ['Night Letters','海の記憶',0,'#71808a',-3,57.623,'Night Letters']
]
export const demos=tracks.map(([album,artist,year,color,tile,duration,title],i)=>({
 id:'d'+i,album,artist,albumArtist:artist,year,color,tile,duration,addedAt:0,order:i,
 genres:[['流行','器乐摇滚','轻音乐','爵士','轻音乐','电子','节奏布鲁斯','氛围音乐','流行','节奏布鲁斯','嘻哈','轻音乐'][i]],title,lossless:i===2,format:i===2?'FLAC':'OGG',quality:i===2?'FLAC 无损 · 16 bit · 44.1 kHz · 立体声':'Ogg Vorbis · 44.1 kHz · 立体声',
 no:1,src:'./media/'+i+(i===2?'.flac':'.ogg'),cover:tile>=0?'./media/art.png':tile===-3?'./media/night.svg':'./media/'+i+'.png',demo:true
}))
const moon=[
 ['また夜が明ければお別れ','天亮的时候又要分别了','ma ta yo ga a ke re ba o wa ka re'],
 ['夢は遠きまぼろしに','梦像远方一缕朦胧的幻影','yu me wa to o ki ma bo ro shi ni'],
 ['あなたを追いかけ','追寻着你的身影','a na ta wo o i ka ke'],
 ['水辺で揺れる花','水边轻轻摇曳的花','mi zu be de yu re ru ha na'],
 ['小さな星を数えた','数着微小的星星','chi i sa na ho shi wo ka zo e ta'],
 ['風が名前を呼ぶ','风唤起你的名字','ka ze ga na ma e wo yo bu'],
 ['青い窓の向こうに','在那扇蓝色的窗外','a o i ma do no mu ko u ni'],
 ['月のかけらがひとつ','只剩一片月光','tsu ki no ka ke ra ga hi to tsu'],
 ['そっと手を伸ばして','悄悄伸出手','sot to te wo no ba shi te'],
 ['涙の跡をなぞる','轻轻拂过泪痕','na mi da no a to wo na zo ru'],
 ['眠れない夜の中で','在睡不着的夜里','ne mu re na i yo ru no na ka de'],
 ['遠い海の音がする','听见远处大海的声音','to o i u mi no o to ga su ru'],
 ['いつか巡る季節に','在某个重来的季节里','i tsu ka me gu ru ki se tsu ni'],
 ['あの日の空を映して','映出那一天的天空','a no hi no so ra wo u tsu shi te'],
 ['またここで逢いましょう','就让我们在这里重逢','ma ta ko ko de a i ma sho u'],
 ['朝の光を待ちながら','一起等待清晨的光','a sa no hi ka ri wo ma chi na ga ra']
]
const sky=[
 ['君の声が光になって','你的声音化作一道光','ki mi no ko e ga hi ka ri ni nat te'],
 ['夏の街を駆け抜けた','穿过盛夏的街道','na tsu no ma chi wo ka ke nu ke ta'],
 ['見上げれば空は青く','抬头是蔚蓝的天空','mi a ge re ba so ra wa a o ku'],
 ['僕らはまだ夢の途中','我们还在追梦的路上','bo ku ra wa ma da yu me no to chu u'],
 ['息を合わせて','调整好同样的呼吸','i ki wo a wa se te'],
 ['小さな音を重ねよう','让细小的声音交叠','chi i sa na o to wo ka sa ne yo u'],
 ['言葉だけじゃ足りなくて','只靠言语还远远不够','ko to ba da ke ja ta ri na ku te'],
 ['ギターを抱いて走った','抱起吉他就奔跑起来','gi ta a wo da i te ha shit ta'],
 ['雨上がりの交差点','雨后的十字路口','a me a ga ri no ko u sa ten'],
 ['視界の隅で光る音','视野一隅的闪光之音','shi ka i no su mi de hi ka ru o to'],
 ['きっと明日も聞こえるよ','明天一定也能听见','kit to a shi ta mo ki ko e ru yo'],
 ['ここから始まる歌','从这里开始的歌','ko ko ka ra ha ji ma ru u ta']
]
const second=[
 ['春を待つ川の上','等待春天的河面上','ha ru wo ma tsu ka wa no u e'],
 ['白い息がほどける','呼出的白雾渐渐散开','shi ro i i ki ga ho do ke ru'],
 ['橋を渡る二人の','过桥的两个人','ha shi wo wa ta ru fu ta ri no'],
 ['影がひとつに重なった','影子重叠成了一个','ka ge ga hi to tsu ni ka sa nat ta'],
 ['古い手紙を開けば','打开那封旧信','fu ru i te ga mi wo hi ra ke ba'],
 ['夏の匂いがする','还闻得到夏日的气息','na tsu no ni o i ga su ru'],
 ['小さな字で書かれた','那行小小的字迹','chi i sa na ji de ka ka re ta'],
 ['約束を覚えてる','记得我们许下的约定','ya ku so ku wo o bo e te ru'],
 ['秋の風に吹かれて','被秋风轻轻吹动','a ki no ka ze ni fu ka re te'],
 ['駅の時計が揺れる','车站的钟摇晃着','e ki no to ke i ga yu re ru'],
 ['あの日と同じホームに','和那天一样的月台上','a no hi to o na ji ho o mu ni'],
 ['灯りがひとつともる','有一盏灯亮了起来','a ka ri ga hi to tsu to mo ru'],
 ['冬の空に手を振る','向冬日的天空挥手','fu yu no so ra ni te wo fu ru'],
 ['細い月が笑った','一弯细月笑了','ho so i tsu ki ga wa rat ta'],
 ['別れの言葉のあとで','在那句告别之后','wa ka re no ko to ba no a to de'],
 ['続きの歌を見つけた','我找到了歌的下一段','tsu zu ki no u ta wo mi tsu ke ta']
]
const refrain=[
 ['遠く離れた街で','在相隔遥远的城市里','to o ku ha na re ta ma chi de'],
 ['同じ空を見るなら','如果还看着同一片天空','o na ji so ra wo mi ru na ra'],
 ['夜明けを告げる鳥に','就让报晓的鸟儿','yo a ke wo tsu ge ru to ri ni'],
 ['この歌を預けよう','捎去这首歌吧','ko no u ta wo a zu ke yo u'],
 ['ひとりきりの窓辺で','在独自一人的窗边','hi to ri ki ri no ma do be de'],
 ['風がそっと鳴るたび','每当风声轻轻响起','ka ze ga sot to na ru ta bi'],
 ['いつかの小さな声が','仿佛那天轻柔的声音','i tsu ka no chi i sa na ko e ga'],
 ['聞こえる気がしたよ','又传到了我的耳边','ki ko e ru ki ga shi ta yo'],
 ...moon.slice(0,4),...moon.slice(12)
]
const bridge=[
 ['海辺に残した足跡','我们留在海边的足迹','u mi be ni no ko shi ta a shi a to'],
 ['波に消えてゆくけど','尽管会消失在浪花里','na mi ni ki e te yu ku ke do'],
 ['潮騒の響きだけは','只有那阵潮声','shi o sa i no hi bi ki da ke wa'],
 ['今もここにあるよ','至今还留在这里','i ma mo ko ko ni a ru yo'],
 ['長い夜が終わる','漫漫长夜就快结束','na ga i yo ru ga o wa ru'],
 ['窓を少し開けた','把窗子推开一点','ma do wo su ko shi a ke ta'],
 ['青い空の向こうから','从蓝天的另一边','a o i so ra no mu ko u ka ra'],
 ['朝が迎えに来る','清晨来迎接我们了','a sa ga mu ka e ni ku ru']
]
const moonTiming=[[4,moon],[20,refrain],[40,second],[56,refrain],[72,bridge],[80,refrain.slice(0,8)],[88,moon.slice(12)]]
export function sampleLyrics(id){
 if(id==='d2')return moonTiming.flatMap(([bar,section])=>section.map((lines,i)=>({time:.19+(bar+i)*240/78,lines})))
 return (id==='d1'?sky:[]).map((lines,i)=>({time:.19+i*480/118,lines}))
}
