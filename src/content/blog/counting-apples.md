---
title: Counting Apples
date: 2026-11-26
description: a MacBook is Python, my laptop is C++.
---

In the first couple of weeks of uni, everyone's laptop came out at some point, and it was MacBook, MacBook, MacBook. And it isn't just CS. Walk around anywhere on campus and count the Apple logos.

Mine gets questions, because nobody recognises it. One person saw the logo and asked what it was, because it looked kind of cool. Someone else went, "dude, that's a Razer logo, that's crazy." I said yeah, it was kind of expensive.

## How I ended up with a Razer

It was 2023 and I'd just finished my GCSEs. My mum said I could have any laptop I wanted, so I got a Razer Blade 14: a Ryzen 9, an RTX 4060, and the build quality that makes Razers feel like Razers.

Honestly, I didn't buy it to be different. I bought it because it had a GPU and a nice CPU, so it could game, and because a Windows laptop gave me flexibility a MacBook didn't back then. Running Linux on a Mac wasn't really a thing in 2023. Asahi Linux existed, but if you'd asked a general tech person whether you could put Linux on a MacBook, with M1 out for a couple of years, they'd have looked at you like, M1 has been out for a couple of years, what is wrong with you?? It's still not common now; few people daily-drive it. If you wanted Linux, you either bought a Linux laptop, like a Framework (I didn't meet anyone who owned one until this year), or you bought a Windows laptop and installed it yourself.

For the first two years I didn't use it anywhere near its potential. I gamed on it now and then, and I did some programming, including my A-Level [Unity project](/projects/rl-unity/). I didn't really know what I was doing yet, so I leaned on how other people set up their development environments, and for that, Windows was fine.

Then uni happened, and I started doing real programming, and I was bad at it. Now I know what a linter is, how to set up a formatter, and how Git works, so it makes more sense to care about my development environment. That's why I'm on Ubuntu, with Neovim and a rice I put together myself.

## Why everyone has a MacBook

It's a really good laptop. I don't dispute that at all. Above all: the battery life. Motherfucking battery life, dude. People go about a week without charging theirs. I can't make it through one lecture. It's insane.

But the way I think about it: a MacBook is Python. It gives you everything up front and you can get stuff done. My laptop is C++. It makes you learn how it works, which is satisfying, but not particularly flashy.

## What it taught me

I installed Ubuntu in January, halfway through first year, and it taught me that I **love** the command line. It taught me that when something breaks, you have to dig in and fix it yourself, and that's how you find out how the system actually works. You end up learning about polling fucking audio ports. You end up writing JavaScript to make a nice status line. You learn about dotfiles. You learn a shit ton of CSS and Lua for no real reason.

Take the headphone jack. Headphones plugged in at boot worked; plug them in later and the laptop acted like they weren't there. It turns out the sound chip in this Blade (a Realtek ALC298) never tells the kernel when something is plugged in. The kernel only checks the jack when the chip powers up, so plug in after that and nothing happens.

My first theory was power saving: if the chip never sleeps, it should notice. I turned power saving off, and it made things worse. The fix that worked was to tell the sound driver to just go and look, every half a second:

```
options snd_hda_intel jackpoll_ms=500,500,500,500
```

One line in a modprobe config. Before that line, I was restarting my laptop at least once a day just to get my fucking audio back. It was horrific. (On Windows, when the audio drops, I still have to.) I also wrote a script on a keyboard shortcut that restarts the whole audio stack and relaunches Discord and Spotify, for whenever anything else goes wrong.

## What it costs

A lot. Mine's the base model, and that was [£2.5k at launch](https://www.trustedreviews.com/reviews/razer-blade-14-2023). The 14-inch MacBook Pro that year [started at £2.1k](https://www.trustedreviews.com/news/apple-macbook-pro-2023-pricing-gives-brits-another-pound-ing-4295827), and that MacBook would have lasted me until now, no problem. One bought today will probably last me the next ten years. However, neither of those two could run Cyberpunk 2077 or GTA V at the quality I can run them on this.

And at this point I'm thinking about replacing the battery: it holds about 78% of what it did new, and a replacement is expensive. Replacement keys either come from a company in the US or mean sending the whole thing to Razer, and both are expensive too.

If something big goes wrong, that's probably it for it as my main machine. It becomes a gaming laptop, or I strip it down to its bare parts or some bullshit so it cools better. It is dying.

## So, a MacBook next?

Maybe. I could have asked for a new laptop at any point, or bought a ThinkPad or an old MacBook, and I just never have. It hasn't even crossed my mind. I have a Razer, I'm proud of it, and I wear it on my sleeve. Literally, at this point: in the last couple of months it's picked up a lot of stickers, and it looks more like mine than it ever has.

When the time comes, I might give in and get a MacBook. Or a ThinkPad. I don't know. What I do know is that the day this thing properly pisses me off, it becomes a desk computer, and honestly I'm thinking about doing that soon anyway.
