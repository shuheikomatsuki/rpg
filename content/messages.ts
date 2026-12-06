import type { Messages } from '../src/game/world.ts';

export const messages: Messages = {
  'sign.town': [
    'ここはテスト用の町。\n北に店と民家、南に池がある。',
    '夜になると、街灯に明かりがともる。暗い道でも迷わないように、早めに宿を探そう。',
  ],
  'talk.elder': ['この町も、ずいぶん人が増えたものじゃ。', '昔はこのあたりにも、モンスターがよく出たんじゃがのう。'],
  'talk.pond': ['池の魚に、えさをやっているんだ。夜になると、街灯の明かりが水にうつってきれいだよ。'],
  'talk.house-a': ['あら、いらっしゃい。外は暗くなる前に、帰ってくるのよ。'],
  'talk.shop-clerk': ['いらっしゃいませ！ 道具と食料なら、うちにおまかせください。'],
  'label.party': ['パーティー'],
  'label.items': ['持ち物'],
  'label.save': ['セーブ'],
  'label.continue': ['つづきから'],
  'label.new-game': ['はじめから'],
  'title.found-save': ['セーブデータがあります。'],
  'menu.party': ['{name}　レベル{level}\nHP {hp}／{maxhp}　MP {mp}／{maxmp}\n攻撃 {atk}　守備 {def}　素早さ {agi}'],
  'menu.money': ['お金 {money}'],
  'menu.item-line': ['{item}　×{count}'],
  'menu.no-items': ['何も持っていない。'],
  'menu.saved': ['セーブしました。'],
  'menu.cannot-save': ['今はセーブできない。'],
  'sign.shop': ['店の看板だ。「道具と食料、なんでもそろいます。営業は朝9時から夜10時まで」と書かれている。'],
};
