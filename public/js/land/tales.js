// The story: twelve chapters, from the stolen lamp to the mountain and back.
import { P, trail, say, ask, run, hour, gift, cast_, send, go, meet, ride, race, fight, waves, gather, smash, hoops, hunt, tail, swarm, press } from './steps.js';

export const CAST = { chacha: 'Chacha', jugnu: 'Jugnu', meera: 'Inspector Meera', zoya: 'Zoya', bunty: 'Bunty', kaveri: 'Kaveri', sardar: 'Paaji', tashi: 'Tashi', raakh: 'Raakh', dhruv: 'Ranger Dhruv', lata: 'Lata', mohan: 'Mohan', rukmini: 'Rukmini', mukhiya: 'Mukhiya ji' };
export const DRESS = { dhruv: 'ranger', lata: 'sari2', mohan: 'man4', rukmini: 'sari3', mukhiya: 'man3' };
const T = (n, ...a) => trail(...n.split('>'), ...a);

export const TALES = [
  { name: 'The lamp goes out', isle: 'Sangam', by: 'chacha', at: P('Assi Ghat', -34, 6), about: 'The flame at Assi Ghat burned for five hundred years. This morning it is gone.', guns: ['katta'],
    steps: () => [
      say(['chacha', 'Beta, you came home on the wrong morning. Look at the platform. Empty.'], ['chacha', 'The Akhand Jyot burned there for five hundred years. Last night, men with ash on their faces carried it off.'], ['chacha', 'Raakh\'s men. He wants every lamp on these islands dark, so that people have to buy light from him.'], ['chacha', 'We answer tonight with a thousand small diyas. I need the oil jars that fell off my cart on the road. Take the cart, and take this old katta too.']),
      gift(['katta'], { chai: 2 }, 'Katta'),
      ride('cart', P('Assi Ghat', -62, 4), 'Climb onto the bullock cart'),
      gather([T('Assi Ghat>Purana Shahar', 6, 7)[0], T('Assi Ghat>Purana Shahar', 9, 10)[0], T('Assi Ghat>Purana Shahar', 13, 14)[0]], 'jar', 'Pick up the oil jars on the road', { what: 'Oil jar' }),
      say(['', 'Three men step onto the road, faces grey with ash. "Chacha\'s errand boy. Leave the oil and walk."']),
      fight(T('Assi Ghat>Purana Shahar', 15, 16)[0], [[.05, 'lathi', 4, 5], [.05, 'lathi', -5, 3], [.1, 'katta', 2, -6]], 'Deal with the three thugs', { sight: 70 }),
      gather([T('Assi Ghat>Purana Shahar', 15, 16)[0]], 'paper', 'See what they dropped', { what: 'Clue' }),
      say(['', 'A tea bill from Lal Chowk. On the back, in pencil: "Truck leaves tonight. Ask for the boy with the red bike."']),
      ride('taxi', T('Assi Ghat>Purana Shahar', 17, 18)[0], 'Take the taxi parked on the road'),
      go(P('Lal Chowk', 0, 14), 'Drive to Lal Chowk', { r: 42 }), meet('jugnu', P('Lal Chowk', 6, 4), 'Find the boy with the red bike'),
      say(['jugnu', 'Whoa, easy! I carry parcels, I don\'t steal gods. My name is Jugnu.'], ['jugnu', 'Yes, I saw the truck. And if you can keep up with me, I\'ll show you where it goes.'])] },

  { name: 'Red bike, no brakes', isle: 'Sangam', by: 'jugnu', at: P('Lal Chowk', 6, 4), about: 'Jugnu knows every shortcut in Sangam. The truck with the lamp leaves in minutes.', guns: ['katta'],
    steps: () => [
      say(['jugnu', 'The truck loads at Purana Shahar. The straight road takes four minutes. We have two.'], ['jugnu', 'You ride, I\'ll hold on. Twist it and don\'t look at the cows.']),
      ride('bike', P('Lal Chowk', 14, 12), 'Get on Jugnu\'s bike', { rider: 'jugnu' }),
      race([...T('Lal Chowk>Purana Shahar', 5, 47, 5), P('Purana Shahar', 0, 30)], 88, 'Race to Purana Shahar', { r: 11 }),
      say(['jugnu', 'There! The orange truck. Swap seats, I drive better than you.'], ['jugnu', 'Here, my uncle\'s toofan. Do not tell my uncle. Aim for the engine!']),
      gift(['toofan'], { chai: 2, patti: 1 }, 'Toofan'),
      hunt('truck', T('Purana Shahar>Assi Ghat', 5, 112), 'Stop the truck before it reaches the river', { speed: 14, hp: 1300, coat: 0, lead: 4, start: 1, ally: ['jugnu', 'bike'], gunner: 'katta', gap: 19, lose: 'The truck reached the boats' }),
      say(['jugnu', 'Haha! Did you see that? Did you SEE that?'], ['', 'The truck is empty except for sawdust, and a delivery book. One line is underlined: "Glass and brass, five crates. By forest road to Satpura."'], ['jugnu', 'They broke the lamp into pieces. That\'s how you move a thing everybody would recognise.'], ['jugnu', 'The ranger at Van Chowki owes me a favour. Tell Dhruv that Jugnu sent you.'])] },

  { name: 'The tiger\'s road', isle: 'Satpura Van', by: 'dhruv', at: P('Van Chowki', -6, 14), about: 'Poachers are using the old ruins as a store. Go quietly.', guns: ['katta', 'ullu'],
    steps: () => [
      say(['dhruv', 'Jugnu sent you? Then you must be either brave or broke.'], ['dhruv', 'Poachers have a camp in the Purane Khandar. They have three tigers in cages, and since last night, visitors with ash on their faces.'], ['dhruv', 'If they hear you, they will run with the cages. Take my ullu. It is quiet. So should you be.']),
      gift(['ullu'], { patti: 1 }, 'Ullu, the silent rifle'),
      ride('jeep', T('Van Chowki>Purane Khandar', 2, 3)[0], 'Take the forest jeep'),
      go(T('Van Chowki>Purane Khandar', 47, 48)[0], 'Drive to the edge of the ruins', { r: 16 }),
      fight(P('Purane Khandar', 0, 0), [[.15, 'dunali', -26, -30], [.2, 'katta', 20, -34], [.2, 'toofan', 34, 6], [.25, 'vajra', -8, 12], [.2, 'katta', -34, 16], [.25, 'toofan', 12, 34]], 'Clear the poachers. Crouch to stay hidden', { sight: 52, calm: true, quiet: true }),
      smash([P('Purane Khandar', -14, 4), P('Purane Khandar', 10, -10), P('Purane Khandar', 18, 20)], 'cage', 'Break the cages open', { pet: 'tiger', hp: 170 }),
      say(['', 'Three striped shapes slip between the pillars and are gone. Under the last cage is a crate stencilled KAYAL, NAUKA GHAT.'], ['dhruv', 'Go well. And if you ever need a door opened in this forest, the forest will remember.'])], gives: 'ranger' },

  { name: 'Kaveri\'s boat', isle: 'Kayal', by: 'kaveri', at: P('Nauka Ghat', 6, -4), about: 'Smugglers throw their cargo in the backwater at night. Kaveri knows where it floats.', guns: ['katta', 'toofan'],
    steps: () => [
      say(['kaveri', 'You are standing on my rope.'], ['kaveri', 'Thank you. Yes, I saw the crates. They drop them off a boat in the dark and collect them at dawn. It is dawn.'], ['kaveri', 'My father fished here, and his father. I would like these people off my water.']),
      ride('boat', P('Nauka Ghat', 84, 0), 'Get in the boat', { water: true, yaw: -Math.PI / 2 }),
      gather([P('Nauka Ghat', 180, -60), P('Nauka Ghat', 270, 20), P('Nauka Ghat', 350, -90), P('Nauka Ghat', 430, 40), P('Nauka Ghat', 330, 130)].map(p => ({ x: p.x, z: p.z })), 'box', 'Pick up the floating crates', { sea: true, big: 2, r: 8, what: 'Crate' }),
      say(['kaveri', 'Engines. Two of them. Move over, I will steer. You look like you can shoot.']),
      gift(['cheetah'], { patti: 1 }, 'Cheetah'),
      hunt('boat', [[60, 0], [130, -10], [220, -60], [330, -140], [450, -190], [580, -150], [680, -40], [700, 100], [610, 210], [470, 250], [330, 230], [230, 150], [160, 60]].map(([x, z]) => { const p = P('Nauka Ghat', x, z); return { x: p.x, z: p.z, h: 0 }; }), 'Sink the two smuggler boats', { n: 2, loop: true, speed: 11, hp: 620, lead: 3, start: 0, ally: ['kaveri', 'boat'], gunner: 'katta', gap: 34 }),
      say(['kaveri', 'Ha! The fish will complain for a week.'], ['', 'Inside the crates, wrapped in newspaper: a curved piece of old brass, still warm. The newspaper is from Bandar.'], ['kaveri', 'Bandar, then. Find a man called Bunty in Chawl Gali. He talks too much, but he hears everything.'])], gives: 'machhua' },

  { name: 'Godown number seven', isle: 'Bandar', by: 'bunty', at: P('Chawl Gali', 4, 6), about: 'Raakh runs his radio from the docks. No generators, no radio.', guns: ['katta', 'cheetah'],
    steps: () => [
      say(['bunty', 'Oho! You\'re the one from the river! Don\'t look at me. Look at the pigeons. Okay, now look at me.'], ['bunty', 'Raakh talks to all his people by radio. The set is at the Dockyard. Three generators keep it alive.'], ['bunty', 'Three sutli bombs, three generators. Even I can do that sum. Also I packed you some extra. My mother says always pack extra.']),
      gift([], { bomb: 5, patti: 2 }, 'Sutli bombs. Press G to throw'),
      ride('taxi', P('Chawl Gali', 16, 16), 'Take Bunty\'s taxi'),
      go(P('Dockyard', 96, 0), 'Drive to the Dockyard', { r: 26 }),
      smash([P('Dockyard', 40, 34), P('Dockyard', 6, -30), P('Dockyard', -12, 40)], 'engine', 'Blow up the three generators', { hp: 480, boom: true, guards: [[.2, 'toofan', 12, 8], [.25, 'vajra', -14, 12], [.2, 'katta', 0, -26], [.25, 'dunali', -34, -8], [.3, 'cheetah', -40, 20], [.2, 'toofan', 22, -14]], sight: 85, calm: true }),
      say(['bunty', '(on the radio) Hello hello, testing, haha, it\'s MY radio now!'], ['bunty', '(on the radio) Uh. Bad news. Everybody in the port heard that. The road to Naya Shahar is still open. For now.']),
      ride('jeep', P('Dockyard', 92, 12), 'Take a jeep and get out'),
      race([...T('Dockyard>Naya Shahar', 6, 140, 11), P('Naya Shahar', 0, 24)], 150, 'Get to Naya Shahar before they close the road', { r: 13, lose: 'They closed the road' }),
      say(['bunty', 'You made it! I was not worried. I was very worried.'], ['bunty', 'I heard one thing before the radio died. They are sending men to Sarson Khet, to a dhaba, to "teach Paaji a lesson".'], ['bunty', 'Paaji refused to switch off his sign. That\'s all he did.'])] },

  { name: 'The dhaba stays open', isle: 'Sarson Khet', by: 'sardar', at: P('Highway Dhaba', 4, 2), about: 'Paaji will not turn off his light. Forty men would like him to.', guns: ['katta', 'cheetah'],
    steps: () => [
      say(['sardar', 'Sit, sit. First you eat, then we talk about dying.'], ['sardar', 'They told me, Paaji, switch off the sign at night. I said, puttar, this sign has been on since 1984. A truck driver sees it and knows he is not alone.'], ['sardar', 'My son was in the army. He left me a sher. It is too heavy for me now. For you, it is just right.']),
      gift(['sher'], { patti: 3, chai: 3, bomb: 2, armor: 50 }, 'Sher, the machine gun'),
      hour('dusk'),
      waves(P('Highway Dhaba', 2, 0), [4, 5, 6], 'Defend the dhaba', { near: 95, far: 66 }),
      hour('day'),
      say(['sardar', 'Balle! Forty years I\'ve been waiting for somebody to break my chairs properly.'], ['', 'One of the men is still breathing, and very willing to talk. Inspector Meera got too close to Raakh. They are holding her in the fort at Suraj Garh, in Registan.'], ['sardar', 'That girl once made a thief return a buffalo. Go get her out.'])] },

  { name: 'The fort of the sun', isle: 'Registan', by: 'jugnu', at: P('Haveli Bazaar', 6, 8), about: 'Inspector Meera is locked in Suraj Garh. The front gate is open, which is never a good sign.', guns: ['katta', 'vajra'],
    steps: () => [
      say(['jugnu', 'You came! I\'ve been selling cold drinks here for two days, waiting. I\'m rich now.'], ['jugnu', 'Meera is in the courtyard of the fort, in a cage, like a parrot. An angry parrot.'], ['jugnu', 'There\'s a jeep behind the haveli and a vajra under the seat.']),
      gift(['vajra'], { patti: 2, smoke: 2, bomb: 2, armor: 25 }, 'Vajra'),
      ride('jeep', P('Haveli Bazaar', 20, 16), 'Take the jeep'),
      go(T('Suraj Garh>Haveli Bazaar', 5, 6)[0], 'Drive up to Suraj Garh', { r: 18 }),
      fight(P('Suraj Garh', 0, 66), [[.25, 'vajra', 10, 2], [.2, 'toofan', -10, 4], [.3, 'cheetah', 22, -4], [.25, 'katta', -20, -2]], 'Clear the gate', { sight: 100, calm: true }),
      fight(P('Suraj Garh', 0, 0), [[.25, 'dunali', 12, 14], [.3, 'vajra', -14, 14], [.25, 'toofan', 24, -10], [.3, 'cheetah', -26, 4], [.2, 'talwar', 4, 9], [.3, 'vajra', 26, 14]], 'Clear the courtyard', { sight: 70 }),
      run(S => S.partnerIn('meera', P('Suraj Garh', 2, 12))),
      smash([P('Suraj Garh', 2, 12)], 'cage', 'Break Meera out', { hp: 200 }),
      say(['meera', 'About time. I counted eleven of them. You?'], ['meera', 'Good. Then we agree. Now walk fast. They always send jeeps.']),
      ride('jeep', P('Suraj Garh', 12, 76), 'Get Meera to the jeep', { rider: 'meera' }),
      race([...T('Suraj Garh>Haveli Bazaar', 8, 84, 9), P('Haveli Bazaar', 0, 26)], 105, 'Drive Meera to Haveli Bazaar', { r: 13, lose: 'They caught up with you' }),
      say(['meera', 'Raakh is not hiding the lamp. He is hiding what he learned from it. Five pieces, five islands, one map to the old temple treasury.'], ['meera', 'We can\'t beat him by road. I know a pilot. She is better than she thinks, and she already thinks a lot of herself.'])] },

  { name: 'Zoya\'s flying lesson', isle: 'Registan', by: 'zoya', at: P('Haveli Bazaar', -10, 12), about: 'A helicopter, eight hoops, and no second helicopter.', guns: ['katta', 'vajra'],
    steps: () => [
      say(['zoya', 'So you are my student. Rules. One: Jump goes up, Crouch goes down. Two: forward means the nose goes down, don\'t panic.'], ['zoya', 'Three: land slowly, or it is your last landing and my last helicopter.']),
      ride('heli', P('Haveli Bazaar', 150, 90), 'Get in the helicopter', { rider: 'zoya' }),
      hoops(P('Haveli Bazaar'), [[150, 45, 230], [40, 70, 420], [-180, 85, 560], [-430, 80, 500], [-600, 95, 250], [-560, 110, -40], [-420, 90, -330], [-180, 70, -430]], 'Fly through the hoops'),
      go(P('Oont Mandi', 0, 0), 'Land at the camel market', { r: 34, on: 'heli', land: true }),
      say(['zoya', 'You scared four camels and nobody died. That is a pass.'], ['zoya', 'Meera says Raakh moves the pieces across the white desert tonight, in three trucks. Bullets won\'t do. I brought something from my cousin. Don\'t ask about my cousin.'])] },

  { name: 'White desert, red sky', isle: 'Safed Rann', by: 'zoya', at: P('Bhunga Basti', 0, 6), about: 'Three trucks cross the salt at sunset. You have a jeep and a very large firecracker.', guns: ['katta', 'agni'], mood: 'dusk',
    steps: () => [
      hour('dusk'),
      say(['zoya', 'Beautiful, no? In moonlight you can read a book here. Pity about the trucks.'], ['zoya', 'This is Agni. One rocket at a time. Lead the target, and please keep the pointed end away from me.']),
      run(S => { S.give(S.me, 'agni', { mag: 1, res: 11 }); S.me.slot(1); S.G.ui.pop('Agni, the rocket'); S.me.bag.patti += 2; }),
      ride('jeep', P('Bhunga Basti', 20, 20), 'Take the jeep onto the salt'),
      hunt('truck', T('Bhunga Basti>Namak Kendra', 14, 80), 'Destroy the three trucks', { n: 3, loop: true, speed: 9, steady: true, hp: 1500, coat: 0, lead: 6, max: 1500, gunner: 'toofan' }),
      say(['zoya', 'Drones! He\'s watching us. Blind him.']),
      gift(['cheetah'], {}, 'Cheetah'),
      swarm(P('Namak Kendra', -60, 0), 6, 'Shoot down the spy drones'),
      hour('day'),
      say(['', 'Two brass pieces in the wreckage. And a problem: the drones knew exactly where you would be.'], ['meera', 'Only somebody in our own tea circle knew. My informants all work in Chai Bagan. One of them is his.'])] },

  { name: 'Three cups of tea', isle: 'Chai Bagan', by: 'meera', at: P('Tea Factory', 4, 22), about: 'One of three tea workers is Raakh\'s spy. Listen carefully.', guns: ['katta', 'cheetah'],
    steps: () => [
      say(['meera', 'Three people knew about the Rann. Lata picks leaves, Mohan runs the dryer, Rukmini keeps the accounts.'], ['meera', 'Here is what I know. The spy sent a message at four yesterday, from the telephone in the office. The office is locked. And it rained from three to five.'], ['meera', 'Talk to all three. Then come and tell me who.']),
      meet('lata', P('Tea Factory', -40, 44), 'Talk to Lata among the tea bushes'),
      say(['lata', 'Yesterday at four? I was out in the rows, we don\'t stop for rain. Look at my shawl, it still hasn\'t dried.'], ['lata', 'I did see a light in the office. I thought, Rukmini is working late again.']),
      meet('mohan', P('Tea Factory', 30, -8), 'Talk to Mohan at the dryer'),
      say(['mohan', 'At four? I was out delivering sacks on my scooter, all the way to Bagan Basti and back. Lovely dry afternoon, no trouble on the road.'], ['mohan', 'I have a key to the office, yes. Everybody knows that. Why?']),
      meet('rukmini', P('Tea Factory', -18, 26), 'Talk to Rukmini'),
      say(['rukmini', 'I was at my sister\'s in Bagan Basti until six, ask anyone. I got soaked walking home.'], ['rukmini', 'I gave my office key to Mohan last week, because the lock sticks.']),
      meet('meera', P('Tea Factory', 4, 22), 'Go back to Meera'),
      ask('meera', 'So. Who is it?', [['Lata', false, 'Her shawl is still wet, and she was seen in the rows. Think about the rain.'], ['Mohan', true, 'A lovely dry afternoon, in the middle of a storm. And he has the key. Well done.'], ['Rukmini', false, 'She was soaked, and she gave her key away. Think about who told us it was dry.']]),
      say(['', 'A scooter coughs into life behind the factory.'], ['meera', 'He heard us! Go!']), send('mohan'),
      ride('bike', P('Tea Factory', 20, 12), 'Get on the bike'),
      tail('scooter', 'man4', T('Tea Factory>Bagan Basti', 1, 73), 6, 'Catch Mohan', { speed: 16, r: 16 }),
      say(['mohan', 'Okay! Okay! He pays my daughter\'s school fees, what was I supposed to do?'], ['mohan', 'The last pieces are in Pathar Nagari. Three of them, buried where the shadows of the stones point. He doesn\'t have them yet. That is all I know, I swear.'], ['meera', 'Your daughter\'s fees, I will look into. You, go to the stones.'])] },

  { name: 'What the stones hide', isle: 'Pathar Nagari', by: 'mukhiya', at: P('Tungabhadra Basti', 4, 4), about: 'Three brass pieces, one ruined city and some very old guards.', guns: ['katta', 'bijli'],
    steps: () => [
      say(['mukhiya', 'My grandfather\'s grandfather buried them. One where the king listened to music. One where the king\'s elephants drank. One where nobody goes, because of the bees.'], ['mukhiya', 'The bees left in 1962. I would not tell Raakh\'s people that.']),
      gift(['bijli'], { patti: 2 }, 'Bijli'),
      ride('bike', P('Tungabhadra Basti', 16, 16), 'Take the bike'),
      go(T('Tungabhadra Basti>Pathar Mandap', 54, 55)[0], 'Ride to the ruined city', { r: 20 }),
      gather([P('Pathar Mandap', -40, -52), P('Pathar Mandap', 58, 30), P('Pathar Mandap', -20, 74)], 'piece', 'Search the ruins for the lamp pieces', { hint: true, what: 'Lamp piece' }),
      say(['', 'The last piece hums in your hand. Behind you, steel slides out of leather.'], ['', '"He said you would do the digging for us."']),
      gift(['talwar'], { armor: 50, patti: 1 }, 'You pull an old talwar from the stones'),
      waves(P('Pathar Mandap', -20, 60), [3, 4, 5], 'Hold the ruins', { guns: ['talwar', 'talwar', 'katta', 'dunali', 'vajra'], far: 48 }),
      say(['meera', '(on the radio) All five pieces. We have the whole lamp except the flame itself. Raakh kept that.'], ['meera', '(on the radio) He has it on Himgiri, at the top, where nobody can follow. Take something warm.'])], gives: 'pahadi' },

  { name: 'Ash and snow', isle: 'Himgiri', by: 'tashi', at: P('Pahadi Gaon', 4, 8), about: 'Raakh is at the stupa above the clouds. Bring the flame home.', guns: ['katta', 'vajra'],
    steps: () => [
      say(['tashi', 'You are the one with the lamp. My grandmother said somebody would come. She also said it would be somebody taller.'], ['tashi', 'He has a mast at Baraf Chowki. With it, he calls for more men. Take it down first, or you will be fighting all winter.'], ['tashi', 'Then the stupa. He sits there alone and looks at the flame. I think he has forgotten why he took it.']),
      gift(['vajra', 'garud'], { patti: 3, chai: 3, bomb: 3, armor: 50 }, 'Vajra and Garud'),
      ride('jeep', P('Pahadi Gaon', 18, 20), 'Take the jeep up the mountain'),
      go(T('Pahadi Gaon>Baraf Chowki', 108, 109)[0], 'Drive to Baraf Chowki', { r: 18 }),
      smash([P('Baraf Chowki', 4, 4)], 'mast', 'Bring down the radio mast', { hp: 900, boom: true, guards: [[.3, 'vajra', 16, 12], [.3, 'cheetah', -18, 10], [.35, 'bijli', -10, -22], [.25, 'toofan', 14, -14], [.3, 'vajra', 26, -4], [.25, 'dunali', -4, 14]], sight: 95, calm: true }),
      say(['zoya', '(on the radio) Mast is down! I\'m dropping you a helicopter. Please note the word "dropping".']),
      ride('heli', P('Baraf Chowki', 60, 40), 'Get in the helicopter'),
      go(P('Shanti Stupa', 74, 0), 'Fly to Shanti Stupa and land', { r: 40, on: 'heli', land: true }),
      run(S => S.person_('raakh', S.field.free(P('Shanti Stupa').x + 34, P('Shanti Stupa').z + 4), { brave: true })),
      say(['raakh', 'Sit. Look at it. Five hundred years, and nobody ever asked it if it was tired.'], ['raakh', 'My village had no light. We could see yours, across the water, every night. Do you know what that is like?'], ['raakh', 'So I thought: let it be dark for everyone. Then it would be fair.'], ['raakh', 'Come, then. Let us see which of us is ash.']),
      send('raakh'),
      fight(P('Shanti Stupa', 34, 4), [[.36, 'sher', 0, 0, { boss: 700, name: 'Raakh', look: 'raakh', armor: 50 }], [.2, 'vajra', 14, 16], [.2, 'cheetah', -10, 20], [.2, 'talwar', 10, -14]], 'Defeat Raakh', { sight: 140 }),
      gather([P('Shanti Stupa', 34, 4)], 'flame', 'Take back the flame', { what: 'The flame', big: 2.2 }),
      say(['', 'It weighs almost nothing. It is warm all the way down the mountain.']),
      run(S => { S.jump(P('Assi Ghat', -30, 8), 'dusk'); }),
      cast_('chacha', P('Assi Ghat', 0, 6)), cast_('jugnu', P('Assi Ghat', -12, 7)), cast_('meera', P('Assi Ghat', -12, -4)), cast_('zoya', P('Assi Ghat', -15, -7)), cast_('bunty', P('Assi Ghat', -16, 10)), cast_('kaveri', P('Assi Ghat', -8, -9)), cast_('sardar', P('Assi Ghat', -19, 5)), cast_('tashi', P('Assi Ghat', -20, -2)),
      press(P('Assi Ghat', -4, 1), 'Light the lamp at Assi Ghat', 'Light the lamp', S => S.light(P('Assi Ghat', 1, 1))),
      say(['chacha', 'There. Look, across the water. They can see it from the other side again.'], ['chacha', 'We will send wire to his village, and a lamp for every house. It is what we should have done the first time.'], ['chacha', 'And you. Stay for tea. The islands are yours to walk now.'])] }
];
