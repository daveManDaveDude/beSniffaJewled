"""Original crew lines. The number after a reply sets its comic pause in seconds."""


def speaker(role):
    def say(words, pause=.12):
        return role, words, pause
    return say


officer = speaker('officer')
sprite = speaker('sprite')
duchess = speaker('duchess')
herald = speaker('herald')
bass = speaker('bass')
cadet = speaker('cadet')
news = speaker('news')
hush = speaker('hush')
skipper = speaker('skipper')
sprog = speaker('sprog')
chirp = speaker('chirp')
grit = speaker('grit')
rocket = speaker('rocket')
imp = speaker('imp')
sound = speaker('sound')


SCRIPT = {
    'quick': [
        [officer('That pigeon knows too much.')],
        [herald('Release the trombones!'), sound('brass', .04)],
        [hush('Nobody tell the badger.')],
        [sprite('Ooh! A spare Tuesday!')],
        [news('And now, the shipping forecast.'), cadet('Boats!', .14)],
        [duchess('The ducks have voted.'), sound('quack', .08)],
        [bass('A fine day to be a spoon.')],
        [cadet('Who gave the goose a key?')],
        [officer('Sergeant!'), cadet('Yes sir!'), officer('Lovely hat.', .18)],
        [sprite('Quick! Look busy!')],
        [news('Local man wins own raffle.')],
        [bass('The plot thickens.'), sprite('Add milk!', .10)],
        [herald('Make way for the tiny horse!'), sound('hooves', .01)],
        [duchess('Ooh, very la-di-da!')],
        [cadet("Hang on. That's my good elbow!")],
        [officer('A textbook manoeuvre.'), hush('Wrong book.', .15)],
        [sprite("It's got little legs!")],
        [news('Weather update. Still outside.')],
        [herald('A standing ovation!'), sound('claps', .07)],
        [bass("That's tomorrow sorted.")],
        [duchess('Fancy a biscuit?'), cadet('Professionally?', .12)],
        [officer('Excellent. Cancel the ferret.')],
        [hush('The wallpaper is listening.')],
        [sprite('Ta da!'), sound('bell', .03), bass('I did the bell.', .08)],
        [cadet('Why is the floor sticky?')],
        [herald('By the power of gravy!')],
        [duchess('The curtains are revolting!')],
        [news('Lost and found. One echo.'), sprite('Echo!', .09)],
        [bass('Smooth. Like a shaved peach.')],
        [officer('Right. Tea break.'), sound('sip', .03)],
        [cadet('Oh good! The brakes work!'), sound('bonk', .08)],
        [sprite('A round of applause for the carpet!')],
        [duchess("There's a moose in the quiet carriage.")],
        [herald('All rise!'), bass('Bit comfy.', .17)],
        [news('Scientists confirm. Quite bouncy.'), sound('spring', .01)],
        [hush('Act natural.'), bass("I'm a shrub.", .18)],
        [officer('Very good. As we rehearsed.')],
        [sprite("I'm in charge of the little flag!")],
        [bass('Somewhere, a banjo.'), sound('twang', .04)],
        [duchess('Well, butter my crumpet!')],
        [sprog('Wait for me!'), sound('scramble', .01)],
        [skipper('A kilt? On a cannon?!')],
        [chirp('Wheee! Do it again!')],
        [grit('Get that duck a helmet!'), sound('quack', .035)],
        [rocket('Nobody move! The jelly can see us!')],
        [imp('I was using that!')],
        [sprog('Ooh! Is it my birthday?'), officer('It was.', .09)],
        [chirp('Ta-da!'), sound('squeak', .05), imp('Ta-don\'t!', .09)],
    ],
    'big': [
        [officer('Any survivors?'), cadet('The biscuits, sir!'), sound('snap', .11), cadet('Correction.', .19)],
        [news('We interrupt this programme.'), sound('honk', .10), news('That is all.', .15)],
        [herald('Behold!'), bass('A slightly larger spoon.', .18)],
        [duchess('Is there a doctor?'), cadet('Of geography!', .16)],
        [sprite('I can see the future!'), officer('And?', .13), sprite('Thursday!', .12)],
        [bass('One small step for man.'), sound('splat', .07), bass('Oh dear.', .15)],
        [news('This just in. Gravity quits!'), sound('rise', .02)],
        [herald('Bring out the big guns!'), sound('squeak', .09), officer('Bigger.', .17)],
        [cadet('Permission to panic?'), officer('Granted.', .09), sound('scramble', .045)],
        [duchess('A moment of silence, please.'), sound('cricket', .24), duchess('Lovely.', .14)],
        [hush('The eagle has landed.'), bass('On a duck.', .2), sound('quack', .04)],
        [officer('Roll call!'), sprite('Here!'), cadet('Present!'), bass('Elsewhere.', .14)],
        [herald('And the winner is!'), sound('roll', .01), sprite('A potato!', .05)],
        [news('Live from the scene.'), cadet("It's gone!", .12)],
        [duchess('More drama, please.'), sound('drama', .06), duchess('Much better.', .12)],
        [sprite('Is that the cavalry?'), officer('No. Cyclists.', .12), sound('bicycle', .02)],
        [bass('Meanwhile, in a completely different game.'), sound('rally', .07)],
        [cadet('A talking dog!'), bass('Where?', .13), sound('bark', .07)],
        [herald('Witness the majesty of cheese!')],
        [news('Breaking news.'), sound('snap', .05), news('There it goes.', .12)],
        [officer('Bring me a map!'), sprite('Which bit?'), officer('The middle.', .09)],
        [duchess('Fetch the emergency chandelier!')],
        [cadet('Is this thing on?'), sound('feedback', .03), hush("It's on.", .09)],
        [herald('Thunderous applause!'), sprite("That's the washing machine!", .12)],
        [skipper('Prepare the catapult!'), sprog('Where does the cat go?', .10)],
        [rocket('Take cover!'), sound('drop', .01), imp('That was the cover!', .11)],
        [grit('What goes up...'), sound('rise', .04), chirp('Can I stay up here?', .13)],
        [chirp('Woo hoo!'), imp('Indoor voice!', .07), hush('Woohoo.', .18)],
        [sprog('Is it safe?'), sound('bonk', .10), sprog('Fair enough.', .13)],
        [imp('I meant to do that!'), duchess('Twice?', .13), sound('bonk', .03)],
        [grit('Stand back!'), rocket('How far?'), grit('France!', .15)],
        [skipper('That was the warning shot!'), sound('squeak', .15)],
    ],
    'flame': [
        [officer('Medium rare, please.'), sprite('Too late!', .12)],
        [duchess('Who ordered the flaming salad?')],
        [cadet('My eyebrows!'), bass('Nice while they lasted.', .16)],
        [herald('Let there be toast!'), sound('spring', .06)],
        [imp('My marshmallow!'), rocket('My moustache!', .05)],
        [skipper('Well done!'), sprog('More like charcoal.', .12)],
    ],
    'star': [
        [cadet('My fillings are picking up jazz!'), sound('jazz', .02)],
        [news('The electric bill has arrived.'), sound('till', .04)],
        [duchess('Lovely. The fence is fully charged.')],
        [sprite('Ooh, static!'), officer('At ease, hair.', .08)],
        [rocket('I can taste electricity!')],
        [sprog('Did that tickle?'), grit('Only my skeleton.', .11)],
    ],
    'prism': [
        [officer('Has anyone seen beige?')],
        [sprite('It was here a second ago!'), sound('pop', .03)],
        [bass('Some assembly required.')],
        [news('Missing. One stripe from a rainbow.')],
        [chirp('Abracadabra!'), sound('pop', .01), imp('Where are my pants?', .08)],
        [skipper('Even the paint ran away!')],
    ],
    'nova': [
        [herald('A hole in one!'), bass('In what?', .11)],
        [cadet('Incoming!'), sound('drop', .01), officer('Arrived.', .05)],
        [duchess('Oh, lovely! A sunken lounge!')],
        [sprite('Free gravel! Bring a bucket!')],
        [sprog('Oooh! Room for a pond!')],
        [rocket('Tiny little bang!'), grit('Pardon?', .13)],
    ],
    'comet': [
        [news('The express service will not be stopping.'), sound('zoom', .01)],
        [cadet('Was that a bird?'), duchess('It had indicators!', .14)],
        [herald('Mind the gap!'), sprite('Which one?', .07)],
        [officer("That's one way to trim a hedge.")],
        [imp('Last one to the moon is a turnip!')],
        [chirp('Coming through!'), sound('zoom', .01), skipper('Turnip.', .06)],
    ],
    'supernova': [
        [sprite('I can see my house!'), sound('drop', .01), officer('There it goes.', .07)],
        [news('The moon has lodged a complaint.')],
        [herald('A new world record!'), bass('For noise.', .12)],
        [bass('Gonna need a bigger dustpan.')],
        [grit('Just a little tap.'), sound('drama', .02), sprog('Oops!', .03)],
        [rocket('My hat!'), chirp("It's in space!", .09)],
    ],
    'cascade': [
        [officer('Cease fire!'), cadet("It's doing it by itself!", .09)],
        [duchess('Oh, fabulous! An encore!')],
        [sprite('One more!'), sound('pop', .03), sprite('One more!'), sound('pop', .03), bass('Bedtime.', .08)],
        [news('And the dominoes are still falling.')],
        [chirp('Again!'), imp('Again!'), skipper('Oh, for pity\'s sake!', .1)],
        [sprog("It's stopped!"), sound('pop', .19), sprog('Has it heck!', .07)],
    ],
    'aurora': [
        [duchess("Right. Who's nicked the scenery?")],
        [herald('And for my next trick!'), sound('cricket', .21)],
        [officer('All clear.'), hush('Bit too clear.', .12)],
        [news('Clean up on aisle everywhere.')],
        [imp('Where did everybody go?'), hush('Boo!', .24)],
        [skipper('Well, that saves on the hoovering!')],
    ],
}
