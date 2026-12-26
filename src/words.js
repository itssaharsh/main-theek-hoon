// Every word of the page itself, in both languages. What Riya, Kabir and Mummy say stands in the rounds.
export const WORDS = {
  hi: {
    lead: who => who + ' ke sawaal aasaan hain. Tumhare jawaab nahi.', who: 'Kaun poochhega?', rule: 'Saat manzil, teen dil. Jitna neeche, utne tedhe sawaal.',
    wait: 'Taala khul raha hai', start: 'Chhat se shuru karo', choose: 'Ya koi khuli manzil chuno.',
    countAsk: 'Hum kya ginte hain?', count: 'Bas itna: kab aur kaunsi baar khela, kis manzil tak pahunche, kitne dil bache. Na naam, na awaaz. Bolkar jawaab doge toh Sarvam usse sunega; recording hum nahi rakhte. Internet address ek din yaad rehta hai, sirf roz ki limit ke liye.',
    mic: 'ya bol ke jawaab do', micOn: 'Bolo, sab yaad rahega', micWait: 'Hmm...', micOff: 'Mic band hai. Upar se chuno.',
    question: n => 'Sawaal ' + n, down: 'Neeche chalo', retry: 'Ek aur mauka', result: 'Dekho, kahan tak pahunche',
    lost: 'Ek dil gaya.', kept: 'Dil bach gaya.', saved: 'Is jawaab ne bachaya', first: 'Pehle yeh kaha', doomed: 'Phir yeh. Bas, khatam.',
    reached: f => f + ' tak pahunche.', forgiven: 'Maaf kiya.', left: n => n + (n === 1 ? ' dil bacha' : ' dil bache'), none: 'Teeno dil gaye',
    again: 'Phir se khelo', share: 'Share karo', copied: 'Copy ho gaya', map: 'Manzil chuno',
    brag: (f, q) => 'Main Theek Hoon. Meri aakhri manzil: ' + f + '. Mujhe le dooba: “' + q + '” Ab tumhari baari.', bragWon: 'Main Theek Hoon. Saaton manzil paar, aur Mummy ne maaf kiya. Ab tumhari baari.',
  },
  en: {
    lead: who => who + '\'s questions are easy. Your answers are not.', who: 'Who asks?', rule: 'Seven floors, three hearts. The deeper you go, the trickier the questions.',
    wait: 'Unlocking the door', start: 'Start on the roof', choose: 'Or pick a floor you have opened.',
    countAsk: 'What do we count?', count: 'Only this: when you played and which try it was, the floor you reached, the hearts you had left. No name, no voice. If you answer out loud, Sarvam listens to understand you; we keep no recording. Your internet address is remembered for a day, only for the daily limit.',
    mic: 'or say your answer', micOn: 'Go on, it will be remembered', micWait: 'Hmm...', micOff: 'The microphone is off. Tap an answer.',
    question: n => 'Question ' + n, down: 'Go down', retry: 'One more chance', result: 'See how far you got',
    lost: 'That cost you a heart.', kept: 'Your heart is safe.', saved: 'The answer that saved you', first: 'First you said this', doomed: 'Then this. That was it.',
    reached: f => 'You got as far as: ' + f, forgiven: 'Forgiven.', left: n => n + (n === 1 ? ' heart left' : ' hearts left'), none: 'All three hearts gone',
    again: 'Play again', share: 'Share', copied: 'Copied', map: 'Pick a floor',
    brag: (f, q) => 'Main Theek Hoon. I got as far as: ' + f + '. What finished me: “' + q + '” Your turn.', bragWon: 'Main Theek Hoon. All seven floors, and Mummy forgave me. Your turn.',
  },
}
