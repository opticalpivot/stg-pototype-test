// Short form of a battle report (compactReportText). These are rewrite rules, not sentences:
// [pattern, replacement]. {num:1} is group 1 rounded to a rough figure. A language may use [] to keep full reports.
I18N.add('zh-Hant',{
  'battle-compact.opening':['^戰場：[\\s\\S]*?我軍\\s*\\d+\\s*隊，\\s*共\\s*(\\d+)\\s*人[；;]\\s*敵軍\\s*\\d+\\s*隊，\\s*共\\s*(\\d+)\\s*人[\\s\\S]*$','我軍約{num:1}人，敵軍約{num:2}人。'],
  'battle-compact.lines':[
    ['敵軍第(\\d+)隊','敵$1隊'],['第(\\d+)隊','$1隊'],
    ['敵斥候\\s*(\\d+)','敵斥候$1'],['斥候\\s*(\\d+)','斥候$1'],
    ['\\s+((?:殘部)?返營|已|於|收到|潰逃|持續|去不了|辦不到)','$1'],
    ['已確認全滅','全滅'],['殘部返營','返營'],['整隊完畢','整隊完成'],['已抵達','抵達'],
    ['正在行軍','行軍'],['正在固守','固守'],['原地待命','待命'],
    ['約\\s*(\\d+)\\s*人','約{num:1}人'],
  ],
  // A head count inside any sentence, replaced by words where a scenario uses vague strength. [] keeps digits.
  'battle-compact.figure':['(?:大約|約莫|約)?\\s*(\\d+)\\s*人'],
  // Words coloured inside a spoken report (alternatives of one pattern).
  'battle-compact.keywords':['敵軍第\\d+隊','敵斥候\\d*','第\\d+隊','約?\\d+人','(?:近)?[一二兩三四五六七八九十百千萬零]+(?:多人|人上下)','近[一二兩三四五六七八九十百千萬零]+人','全滅','潰逃','交上手','接戰','交戰','佔領','抵達','固守','返營'],
  // Unit names are shortened on map name plates.
  'battle-compact.plateName':[['(?:預備隊|前衛|隊)$','']],
  // Unit names are shortened on the replay board.
  'battle-compact.unitName':[['隊$',''],['預備','']],
});
