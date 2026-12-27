// Every word of the page itself, in both languages. What Riya, Kabir and Mummy say stands in the rounds.
export const WORDS = {
  hi: {
    lead: who => who + ' ke sawaal aasaan hain. Tumhare jawaab nahi.', who: 'Kaun poochhega: girlfriend Riya ya boyfriend Kabir?', rule: 'Awaaz on karo. Saat manzil, teen dil.',
    wait: 'Taala khul raha hai', start: 'Chhat se shuru karo', choose: 'Ya koi khuli manzil chuno.',
    countAsk: 'Hum kya ginte hain?', count: 'Bas itna: kab aur kaunsi baar khela, kis manzil se kis manzil tak, kitne dil bache, aur jis manzil ne giraya, woh doosri baar paar hui ya nahi. Na naam, na awaaz. Bolkar jawaab doge toh Sarvam usse sunega aur samjhega; na recording hum rakhte hain, na tumhare shabd. Internet address ek din yaad rehta hai, sirf roz ki limit ke liye.',
    mic: 'ya apne shabdon mein bolo', micOn: 'Bolo, sab yaad rahega', micWait: 'Hmm...', help: 'Baat karne ke liye koi hai, abhi, free: Tele-MANAS, 14416, din-raat.', micOff: 'Mic abhi band hai. Upar se chuno.',
    question: n => 'Sawaal ' + n, down: 'Neeche chalo', retry: 'Ek aur mauka', result: 'Dekho, kahan tak pahunche', fall: 'Neeche Mummy jaag rahi hai', up: 'Chalo, so jao', skip: 'Seedha result dekho',
    leave: 'Achha, chalo phir', stay: 'Ruko. Kya hua?', hear: 'Phir se suno',
    lost: 'Ek dil gaya.', kept: 'Dil bach gaya.', saved: 'Is jawaab ne bachaya', said: 'Tumne kaha',
    reached: f => f + ' tak pahunche.', forgiven: 'Maaf kiya.', left: n => n + (n === 1 ? ' dil bacha' : ' dil bache'), none: 'Teeno dil gaye',
    again: 'Phir se khelo', from: f => f + ' se phir khelo', share: 'Share karo', copied: 'Copy ho gaya', map: 'Manzil chuno',
    brag: (who, joke, f) => 'Main Theek Hoon: ' + who + ' ne pakad liya. “' + joke + '” ' + f + ' tak pahunche. Ab tumhari baari, awaaz on karke.', bragWon: 'Main Theek Hoon: saaton manzil paar, aur Mummy ne maaf kiya. Ab tumhari baari, awaaz on karke.',
  },
  en: {
    lead: who => who + '\'s questions are easy. Your answers are not.', who: 'Who asks: your girlfriend Riya or your boyfriend Kabir?', rule: 'Sound on. Seven floors, three hearts.',
    wait: 'Unlocking the door', start: 'Start on the roof', choose: 'Or pick a floor you have opened.',
    countAsk: 'What do we count?', count: 'Only this: when you played and which try it was, the floor you began on and the floor you reached, the hearts you had left, and whether you got through the floor that sank you at the second try. No name, no voice. If you answer out loud, Sarvam listens to understand you; we keep neither the recording nor your words. Your internet address is remembered for a day, only for the daily limit.',
    mic: 'or say it in your own words', micOn: 'Go on, it will be remembered', micWait: 'Hmm...', help: 'Someone is there to talk, right now, free: Tele-MANAS, 14416, day and night.', micOff: 'The microphone is off just now. Pick one above.',
    question: n => 'Question ' + n, down: 'Go down', retry: 'One more chance', result: 'See how far you got', fall: 'Downstairs, Mummy is awake', up: 'Off to bed', skip: 'Skip to the result',
    leave: 'All right, off we go', stay: 'Wait. What happened?', hear: 'Hear it again',
    lost: 'That cost you a heart.', kept: 'Your heart is safe.', saved: 'The answer that saved you', said: 'You said',
    reached: f => 'You got as far as: ' + f, forgiven: 'Forgiven.', left: n => n + (n === 1 ? ' heart left' : ' hearts left'), none: 'All three hearts gone',
    again: 'Play again', from: f => 'Once more: ' + f, share: 'Share', copied: 'Copied', map: 'Pick a floor',
    brag: (who, joke, f) => 'Main Theek Hoon: ' + who + ' caught me. “' + joke + '” I got as far as: ' + f + '. Your turn, sound on.', bragWon: 'Main Theek Hoon: all seven floors, and Mummy forgave me. Your turn, sound on.',
  },
}
