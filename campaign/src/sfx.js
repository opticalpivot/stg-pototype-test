/* 遊戲音效（#23）：全部用 Web Audio 即時合成，沒有音檔、沒有外部素材。
   規則：campaign/docs/SFX.md。劇本音色依配樂的 id 選；沒有專屬音色的劇本用通用版。
   CampaignSfx.play(context, destination, id, when, theme) 排好一個音效，回傳長度（秒），無聲回傳 0。 */
(() => {
'use strict';

// tone(起點秒, 頻率, 長度, 音量, 選項)；to = 滑到的頻率，partials = [[倍率, 音量]]
const tone = (at, freq, dur, level, options = {}) => ({at, freq, dur, level, ...options});
// noise(起點秒, 中心頻率, 長度, 音量)
const noise = (at, band, dur, level, options = {}) => ({at, band, dur, level, noise: true, ...options});

const BELL = [[1, 1], [2.01, .28], [3.02, .1]];
const PLUCK = [[1, 1], [2, .35], [3, .12]];
const HORN = [[1, 1], [2, .4], [3, .18], [4, .07]];
const bell = (at, freq, dur, level) => tone(at, freq, dur, level, {partials: BELL, attack: .012});
const drum = (at, freq, dur, level) => tone(at, freq, dur, level, {to: freq * .55, attack: .01});

const SOUNDS = [
  {id: 'button', label: '按鈕', when: '點選單、開關面板', parts: [
    tone(0, 620, .09, .22, {to: 480, attack: .008})]},
  {id: 'order', label: '下令', when: '封好命令、送出傳令', parts: [
    drum(0, 170, .14, .3), tone(.02, 392, .2, .22, {partials: PLUCK}), tone(.13, 523.25, .3, .24, {partials: PLUCK})]},
  {id: 'report', label: '軍報到達', when: '一般軍報送到本陣', parts: [
    noise(0, 2200, .16, .12), bell(.09, 659.25, .45, .2), bell(.23, 880, .55, .16)]},
  {id: 'alert', label: '要報停表', when: '重要軍報送到、時間暫停', parts: [
    drum(0, 120, .45, .45), bell(.02, 587.33, .5, .26), drum(.34, 120, .5, .4), bell(.36, 783.99, .9, .26)]},
  {id: 'scout', label: '斥候回報', when: '斥候帶回消息', parts: [
    tone(0, 1150, .14, .16, {to: 1550, attack: .02}), tone(.19, 1150, .12, .13, {to: 1350, attack: .02}),
    tone(.33, 1400, .24, .16, {to: 1050, attack: .02})]},
  {id: 'combat', label: '交戰', when: '收到接敵軍報', parts: [
    drum(0, 105, .5, .5), noise(.03, 2600, .09, .16), noise(.17, 1900, .11, .13),
    drum(.3, 90, .65, .45), noise(.34, 3000, .07, .11)]},
  {id: 'objective', label: '條件達成', when: '勝利條件其中一項成立', parts: [
    bell(0, 523.25, .5, .2), bell(.14, 659.25, .5, .2), bell(.28, 783.99, .9, .24)]},
  {id: 'victory', label: '勝利', when: '戰果為勝', parts: [
    drum(0, 130, .5, .35),
    tone(0, 392, .28, .2, {partials: HORN, attack: .04}), tone(.24, 523.25, .28, .2, {partials: HORN, attack: .04}),
    tone(.48, 659.25, .32, .2, {partials: HORN, attack: .04}), drum(.78, 110, .8, .4),
    tone(.78, 783.99, 1.4, .18, {partials: HORN, attack: .05}), tone(.78, 523.25, 1.4, .12, {partials: HORN, attack: .05}),
    tone(.78, 659.25, 1.4, .1, {partials: HORN, attack: .05})]},
  {id: 'defeat', label: '失敗', when: '戰果為敗', parts: [
    tone(0, 440, .5, .2, {partials: HORN, attack: .06}), tone(.42, 349.23, .55, .2, {partials: HORN, attack: .06}),
    tone(.9, 293.66, 1.4, .2, {partials: HORN, attack: .08}), tone(.9, 146.83, 1.4, .2, {attack: .08}),
    drum(.9, 85, 1.2, .35)]},
  {id: 'draw', label: '和局', when: '戰果為和', parts: [
    drum(0, 110, .5, .35), tone(0, 392, .55, .2, {partials: HORN, attack: .05}),
    tone(.5, 392, .9, .18, {partials: HORN, attack: .05}), tone(.5, 293.66, .9, .14, {partials: HORN, attack: .05})]},
];

// 川中島 1561：樂器比照配樂（尺八、琵琶、太鼓、拍子木），另加陣鉦與馬蹄；陽音階 D E G A B。
// 不用法螺一類的長鳴（配樂時的使用者回饋）。
const biwa = (at, freq, dur, level) => [
  tone(at, freq, dur, level, {partials: [[1, 1], [2, .5], [3, .55], [4, .3], [5, .3], [7, .15]], attack: .008}),
  noise(at, 2000, .05, level * .5, {attack: .006})];
const shaku = (at, freq, dur, level) => [   // 由下往上滑進音，帶氣聲
  tone(at, freq, dur, level, {from: freq * .93, partials: [[1, 1], [2, .25], [3, .12]], attack: .08, hold: true}),
  noise(at, freq * 2, dur, level * .7, {attack: .05, hold: true})];
const clapper = (at, level) => [
  tone(at, 1250, .1, level, {partials: [[1, 1], [2.76, .3]], attack: .005}),
  noise(at, 2500, .04, level * .8, {attack: .004})];
const taiko = (at, dur, level) => [tone(at, 130, dur, level, {to: 62, partials: [[1, 1], [1.6, .25]], attack: .01})];
const gong = (at, freq, dur, level) => [tone(at, freq, dur, level, {partials: [[1, 1], [2.76, .35], [5.4, .1]], attack: .008})];
const hoof = (at, level) => [noise(at, 600, .08, level, {attack: .006}), tone(at, 210, .08, level * .45, {to: 110, attack: .006})];

const KAWANAKAJIMA = {
  button: hoof(0, .5),
  alert: [...taiko(0, .5, .5), ...taiko(.34, .7, .5)],
  combat: [...taiko(0, .5, .5), ...taiko(.24, .5, .42), ...taiko(.48, .75, .55)],
  objective: [   // 溫和的尺八長音：慢起音、少泛音、氣聲輕
    tone(0, 440, 3.6, .14, {from: 440 * .97, partials: [[1, 1], [2, .15]], attack: .35, hold: true}),
    noise(0, 880, 3.6, .05, {attack: .4, hold: true})],
  victory: [...taiko(0, .4, .42), ...taiko(.2, .4, .34), ...taiko(.4, .7, .46),
    ...shaku(.45, 440, .34, .17), ...shaku(.77, 493.88, .26, .17), ...shaku(1.01, 587.33, 1.25, .19),
    ...biwa(1.01, 293.66, 1.1, .14), ...biwa(1.09, 440, 1, .11), ...biwa(1.17, 587.33, .95, .09)],
  defeat: [...shaku(0, 466.16, .6, .18), ...shaku(.56, 440, .55, .17), ...shaku(1.08, 293.66, 1.3, .18),
    ...taiko(1.1, 1.2, .35)],
  draw: [...biwa(0, 440, .6, .22), ...biwa(.45, 440, .7, .18), ...shaku(.55, 329.63, 1, .14), ...clapper(1.5, .14)],
};

// 博南帕克（8 世紀末 馬雅）：陶笛、裂縫木鼓、皮面大鼓、搖響器；沒有弦樂器，也沒有馬。純屬想像。
// 陶笛用 E G A B D。
const ocarina = (at, freq, dur, level, attack = .1) => [
  tone(at, freq, dur, level, {from: freq * .97, partials: [[1, 1], [2, .12], [3, .05]], attack, hold: true}),
  noise(at, freq * 2, dur, level * .35, {attack: attack + .05, hold: true})];
const slit = (at, freq, level) => [   // 裂縫木鼓：短而空的木聲
  tone(at, freq, .22, level, {partials: [[1, 1], [2.4, .22]], attack: .005}),
  noise(at, freq * 2.2, .05, level * .5, {attack: .004})];
const skin = (at, dur, level) => [    // 皮面大鼓：比太鼓高一點，帶手拍的皮聲
  tone(at, 165, dur, level, {to: 92, partials: [[1, 1], [1.5, .35]], attack: .01}),
  noise(at, 700, .07, level * .35, {attack: .006})];
const rattle = (at, level) => [0, .07, .14, .21].map(t => noise(at + t, 1800, .06, level, {attack: .01}));

const BONAMPAK = {
  button: slit(0, 520, .2),
  alert: [...skin(0, .5, .5), ...skin(.34, .7, .5)],
  combat: [...skin(0, .45, .5), ...skin(.24, .45, .42), ...skin(.48, .75, .55)],
  objective: [...ocarina(0, 587.33, 3.6, .09, .35), ...ocarina(0, 592.5, 3.6, .09, .35)],   // 雙管笛：兩管略微錯開
  victory: [...skin(0, .4, .42), ...skin(.2, .4, .34), ...skin(.4, .7, .46),
    ...ocarina(.45, 440, .34, .17), ...ocarina(.77, 493.88, .26, .17), ...ocarina(1.01, 659.25, 1.25, .19),
    ...slit(1.01, 392, .2), ...slit(1.17, 587.33, .18), ...rattle(1.35, .25)],
  defeat: [...ocarina(0, 493.88, .6, .18), ...ocarina(.56, 440, .55, .17), ...ocarina(1.08, 329.63, 1.3, .18),
    ...skin(1.1, 1.2, .35)],
  draw: [...slit(0, 392, .24), ...slit(.45, 392, .2), ...ocarina(.55, 440, 1, .14), ...rattle(1.45, .22)],
};

// 以下五個劇本由同一個骨架產生，次數與長短照 SFX.md；各自只提供樂器和音高。
//   drum(起點, 長度, 音量)  lead(起點, 頻率, 長度, 音量, 起音)  pick(起點, 頻率, 音量)  end(起點)
const kit = ({button, drum, lead, pick, end, long, up, down, same}) => ({
  button,
  alert: [...drum(0, .5, .5), ...drum(.34, .7, .5)],
  combat: [...drum(0, .45, .5), ...drum(.24, .45, .42), ...drum(.48, .75, .55)],
  objective: long,
  victory: [...drum(0, .4, .42), ...drum(.2, .4, .34), ...drum(.4, .7, .46),
    ...lead(.45, up[0], .34, .17), ...lead(.77, up[1], .26, .17), ...lead(1.01, up[2], 1.25, .19),
    ...pick(1.01, up[0] / 2, .16), ...pick(1.11, up[1], .12), ...pick(1.21, up[2], .1)],
  defeat: [...lead(0, down[0], .6, .18), ...lead(.56, down[1], .55, .17), ...lead(1.08, down[2], 1.3, .18),
    ...drum(1.1, 1.2, .35)],
  draw: [...pick(0, same, .22), ...pick(.45, same, .18), ...lead(.55, same * .75, 1, .14), ...end(1.5)],
});
// 皮鼓：起始音高、落點、泛音倍率、拍面雜訊的位置與比例
const skinDrum = (from, to, over, band, slap) => (at, dur, level) => [
  tone(at, from, dur, level, {to, partials: [[1, 1], [over, .3]], attack: .01}),
  noise(at, band, .06, level * slap, {attack: .006})];
// 吹或拉的長音：由略低處滑入
const voice = (partials, breath, scoop = .97, attack = .1) => (at, freq, dur, level, slow = attack) => [
  tone(at, freq, dur, level, {from: freq * scoop, partials, attack: slow, hold: true}),
  ...(breath ? [noise(at, freq * 2, dur, level * breath, {attack: slow + .05, hold: true})] : [])];
// 撥弦
const string = (partials, decay, click = .25) => (at, freq, level) => [
  tone(at, freq, decay, level, {partials, attack: .008}),
  noise(at, 1600, .04, level * click, {attack: .006})];

// 長久手 1584：篠笛、箏、締太鼓；都節（D E♭ G A B♭）。
const fue = voice([[1, 1], [2, .22], [3, .06]], .25, .96);
const koto = string([[1, 1], [2, .55], [3, .2], [5, .12]], .8, .3);
const NAGAKUTE = kit({
  button: koto(0, 587.33, .18).map((p, i) => i ? p : {...p, dur: .2}),
  drum: skinDrum(190, 100, 2.3, 1500, .3),
  lead: fue, pick: koto, end: at => koto(at, 293.66, .18),
  long: fue(0, 783.99, 3.6, .11, .35),
  up: [392, 440, 587.33], down: [466.16, 440, 293.66], same: 440});

// 蘇多梅日 1420：男聲合唱、撥弦詩琴、戰車的鐵鍊；D 多利安。
const choir = (at, freq, dur, level, slow = .14) => [.997, 1.004].flatMap(d =>
  voice([[1, 1], [2, .6], [3, .4], [4, .12]], 0, .985, .14)(at, freq / 2 * d, dur, level * .6, slow));
const lute = string([[1, 1], [2, .4], [3, .3], [4, .1]], .7, .35);
const chain = at => [0, .035, .075].flatMap((t, i) => [
  tone(at + t, 1180 + i * 170, .07, .14, {partials: [[1, 1], [1.53, .6]], attack: .004}),
  noise(at + t, 1900, .03, .16, {attack: .004})]);
const SUDOMER = kit({
  button: chain(0),
  drum: skinDrum(120, 58, 1.8, 420, .45),
  lead: choir, pick: lute, end: chain,
  long: choir(0, 440, 3.6, .12, .45),
  up: [293.66, 392, 440], down: [349.23, 329.63, 293.66], same: 293.66});

// 黑斯廷斯 1066：弓弦琴平行四度、里拉琴、蒙皮盾；G 米索利地亞。
const bow = (at, freq, dur, level, slow = .12) => [freq, freq * .75].flatMap(f =>
  voice([[1, 1], [2, .5], [3, .33], [4, .2], [5, .1]], .12, .995, .12)(at, f, dur, level * .65, slow));
const lyre = string([[1, 1], [2, .3], [3, .45], [6, .06]], .9, .15);
const HASTINGS = kit({
  button: lyre(0, 392, .2).map((p, i) => i ? p : {...p, dur: .22}),
  drum: skinDrum(105, 70, 2.8, 950, .55),
  lead: bow, pick: lyre, end: at => skinDrum(105, 70, 2.8, 950, .55)(at, .25, .2),
  long: bow(0, 392, 3.6, .13, .5),
  up: [392, 493.88, 587.33], down: [392, 349.23, 293.66], same: 392});

// 曼齊刻爾特 1071：奈伊笛、烏德琴、手鼓；D 希賈茲（D E♭ F♯ G A）。
const ney = voice([[1, 1], [2, .35], [3, .1]], .7, .94, .14);
const oud = string([[1, 1], [2, .65], [3, .25], [4, .2]], .55, .5);
const riq = at => [noise(at, 1900, .09, .3, {attack: .004}), tone(at, 330, .1, .18, {to: 250, attack: .005}),
  noise(at + .06, 1700, .06, .13, {attack: .004})];
const MANZIKERT = kit({
  button: riq(0),
  drum: skinDrum(140, 76, 1.45, 260, .7),
  lead: ney, pick: oud, end: riq,
  long: ney(0, 440, 3.6, .12, .4),
  up: [293.66, 369.99, 440], down: [392, 311.13, 293.66], same: 293.66});

// 釣魚城 1259：膜笛、琵琶輪指、拍板、戰鼓；F 五聲（F G A C D）。
const dizi = voice([[1, 1], [2, .2], [3, .35], [5, .18], [7, .08]], .15, .98, .08);
const pipa = (at, freq, level) => [0, .055, .11, .165].flatMap((t, i) =>   // 輪指
  string([[1, 1], [2, .5], [3, .35], [4, .25]], .4, .3)(at + t, freq, level * (i === 3 ? .8 : .4)));
const paiban = at => [tone(at, 820, .09, .2, {partials: [[1, 1], [2.1, .4]], attack: .004}),
  noise(at, 1500, .035, .22, {attack: .004})];
const DIAOYUCHENG = kit({
  button: paiban(0),
  drum: skinDrum(150, 115, 1.59, 600, .25),
  lead: dizi, pick: pipa, end: paiban,
  long: dizi(0, 523.25, 3.6, .11, .35),
  up: [349.23, 440, 523.25], down: [440, 392, 293.66], same: 349.23});

const THEMED = {nagakute: NAGAKUTE, kawanakajima: KAWANAKAJIMA, 'sudomer-1420': SUDOMER, bonampak: BONAMPAK,
  hastings: HASTINGS, 'manzikert-1071': MANZIKERT, 'diaoyucheng-1259': DIAOYUCHENG};
const THEMES = [{id: 'nagakute', label: '長久手（1584 日本）'}, {id: 'kawanakajima', label: '川中島（1561 日本）'},
  {id: 'sudomer-1420', label: '蘇多梅日（1420 波希米亞）'}, {id: 'bonampak', label: '博南帕克（8 世紀末 馬雅）'},
  {id: 'hastings', label: '黑斯廷斯（1066 英格蘭）'}, {id: 'manzikert-1071', label: '曼齊刻爾特（1071 安納托利亞）'},
  {id: 'diaoyucheng-1259', label: '釣魚城（1259 南宋）'}, {id: 'default', label: '通用（新劇本暫用）'}];
// 現在先用無音的種類（SFX.md）。通用版的定義保留，要恢復時從這裡拿掉並補各劇本音色。
const SILENT = new Set(['order', 'report', 'scout']);
const partsOf = (sound, theme) => SILENT.has(sound.id) ? [] : THEMED[theme]?.[sound.id] || sound.parts;
const find = id => {
  const sound = SOUNDS.find(s => s.id === id);
  if (!sound) throw new Error('沒有這個音效：' + id);
  return sound;
};
const length = parts => Math.max(0, ...parts.map(p => p.at + p.dur));
const noiseBuffers = new WeakMap();

// 固定種子的雜訊：每次聽起來一樣。
function noiseBuffer(context) {
  let buffer = noiseBuffers.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0, seed = 1; i < samples.length; i++) {
      seed = (seed * 16807) % 2147483647;
      samples[i] = seed / 1073741823.5 - 1;
    }
    noiseBuffers.set(context, buffer);
  }
  return buffer;
}

// 「本陣案頭」：聲音像從帳外遠處傳來。高頻收掉、起音放慢、加一點短殘響。所有音效都經過這裡。
// 按鈕聲不跟著壓低（button 倍率），免得聽不到。
const DESK = {cutoff: 2000, attack: .03, level: .7, button: 1.45, wet: .18};
const rooms = new WeakMap();
function room(context, destination, wet) {
  let input = rooms.get(destination);
  if (!input) {
    const impulse = context.createBuffer(1, Math.round(context.sampleRate * .45), context.sampleRate);
    const samples = impulse.getChannelData(0);
    let energy = 0;
    for (let i = 0, seed = 7; i < samples.length; i++) {
      seed = (seed * 16807) % 2147483647;
      samples[i] = (seed / 1073741823.5 - 1) * Math.exp(-7 * i / samples.length);
      energy += samples[i] * samples[i];
    }
    for (let i = 0; i < samples.length; i++) samples[i] *= wet / Math.sqrt(energy);
    input = context.createConvolver();
    input.normalize = false;
    input.buffer = impulse;
    input.connect(destination);
    rooms.set(destination, input);
  }
  return input;
}

function envelope(context, output, start, dur, level, attack, hold) {
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level, start + attack);
  if (hold) gain.gain.linearRampToValueAtTime(level * .8, start + dur * .65);
  gain.gain.exponentialRampToValueAtTime(level / 1000, start + dur - .01);
  gain.gain.linearRampToValueAtTime(0, start + dur);
  gain.connect(output);
  return gain;
}

function play(context, destination, id, when = context.currentTime + .02, theme = 'default') {
  const parts = partsOf(find(id), theme);
  if (!parts.length) return 0;   // 這個風格刻意不出聲
  const lowpass = context.createBiquadFilter();
  Object.assign(lowpass, {type: 'lowpass'});
  lowpass.frequency.value = DESK.cutoff;
  lowpass.Q.value = .5;
  lowpass.connect(destination);
  lowpass.connect(room(context, destination, DESK.wet));
  const scale = DESK.level * (id === 'button' ? DESK.button : 1);
  let last = null, end = 0;
  for (const part of parts) {
    const start = when + part.at, stop = start + part.dur;
    const attack = Math.max(part.attack ?? .012, DESK.attack);
    for (const [ratio, weight] of part.partials || [[1, 1]]) {
      let source, input;
      const gain = envelope(context, lowpass, start, part.dur, part.level * weight * scale, attack, part.hold);
      if (part.noise) {
        source = context.createBufferSource();
        source.buffer = noiseBuffer(context);
        input = context.createBiquadFilter();
        input.type = 'bandpass';
        input.frequency.value = part.band;
        input.Q.value = 1.2;
        source.connect(input).connect(gain);
      } else {
        source = context.createOscillator();
        source.frequency.setValueAtTime((part.from || part.freq) * ratio, start);
        if (part.from) source.frequency.exponentialRampToValueAtTime(part.freq * ratio, start + .09);
        if (part.to) source.frequency.exponentialRampToValueAtTime(part.to * ratio, stop);
        source.connect(gain);
      }
      source.start(start);
      source.stop(stop);
      if (stop > end) { end = stop; last = source; }
    }
  }
  last.onended = () => lowpass.disconnect();
  return length(parts);
}

// ---- 戰役內播放。戰場送 dispatch-sfx（本陣得知的事）與 dispatch-battle-combat（依已收到的軍報）。
const KEY = 'stg-sfx';
let prefs = {on: true, volume: 70};
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} };
let theme = 'default', output = null, master = null, pending = new Set(), mini = false;
const lastAt = {}, log = [];
// 同一瞬間的事件只挑一個，免得疊成一團；要報與交戰同時到就先後播。
const PRIORITY = ['victory', 'defeat', 'draw', 'alert', 'combat', 'objective', 'order', 'scout', 'report', 'button'];

function audio() {
  if (!output) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    output = new Audio();
    master = output.createGain();
    master.connect(output.destination);
  }
  if (output.state === 'suspended' && !document.hidden) output.resume();
  master.gain.value = prefs.volume / 100;
  return output;
}
// Open the device on the first gesture anywhere, and build the shared buffers then, so that neither
// happens while the battle is busy loading (#50: a burst of static on the very first click).
function warm() {
  if (!prefs.on || !audio()) return;
  noiseBuffer(output);
  room(output, master, DESK.wet);
}
function flush() {
  const ids = PRIORITY.filter(id => pending.has(id) && partsOf(find(id), theme).length);
  pending = new Set();
  if (!ids.length || !prefs.on || document.hidden || !audio()) return;
  const chosen = ids[0] === 'alert' && ids.includes('combat') ? ['alert', 'combat'] : [ids[0]];
  // A device that has only just started needs more room, or the first sound is already late.
  let when = output.currentTime + (output.currentTime < 1 ? .15 : .05);
  for (const id of chosen) {
    if (when - (lastAt[id] ?? -1e9) < (id === 'button' ? .08 : .8)) continue;   // 高倍率時不連珠炮
    lastAt[id] = when;
    log.push(id);
    if (log.length > 100) log.shift();
    when += play(output, master, id, when, theme) * .8;
  }
}
function request(id) {
  if (!pending.size) setTimeout(flush, 0);
  pending.add(id);
}
function watch(battle) {
  mini = false;
  const doc = battle.document, $ = id => doc.getElementById(id);
  battle.addEventListener('dispatch-sfx', ({detail}) => request(detail.id));
  battle.addEventListener('dispatch-battle-combat', ({detail}) => { if (detail.active) request('combat'); });
  battle.addEventListener('dispatch-side-panel', ({detail}) => { mini = detail.kind === 'mini'; });
  for (const type of ['pointerdown', 'keydown']) battle.addEventListener(type, audio, {capture: true, passive: true});
  battle.addEventListener('click', event => {
    if (!mini && event.target.closest?.('button, [role="button"]')) request('button');
  }, {capture: true});
  if (!$('sheet-sfx')) return;
  $('sheet-sfx').hidden = false;
  $('sfx-on').checked = prefs.on;
  $('sfx-volume').value = prefs.volume;
  $('sfx-on').onchange = e => { prefs.on = e.target.checked; save(); if (prefs.on) request('button'); };
  $('sfx-volume').oninput = e => { prefs.volume = Number(e.target.value); save(); if (master) master.gain.value = prefs.volume / 100; };
  $('sfx-volume').onchange = () => request('button');
}
for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, warm, {capture: true, passive: true});
if (navigator.userActivation?.hasBeenActive) warm();   // a battle opened from the main story
document.addEventListener('visibilitychange', () => { if (output) document.hidden ? output.suspend() : output.resume(); });

window.CampaignSfx = {
  use(id) { theme = id || 'default'; pending = new Set(); },
  watch,
  info: () => ({theme, on: prefs.on, volume: prefs.volume, played: [...log], context: output}),
  list: SOUNDS.map(s => ({id: s.id, label: s.label, when: s.when})),
  themes: THEMES,
  seconds: (id, theme) => length(partsOf(find(id), theme)),
  play
};
})();
