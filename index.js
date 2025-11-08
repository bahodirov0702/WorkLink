const TelegramBot = require('node-telegram-bot-api');
const express = require('express');
const http = require('http');

// 🔹 Token, kanal va admin ID
const token = '8245435037:AAH-TUnHzvjsubzEzrDajHBw4ooAgP12XE4';
const channel = '@WorkedLink';
const adminId = 7077612624; // Admin Telegram ID

// 🔹 Botni ishga tushiramiz
const bot = new TelegramBot(token, { polling: true });
const users = {};

console.log("🤖 Bot ishga tushdi...");

// 🔹 Express server yaratamiz
const app = express();
app.get('/', (req, res) => res.send('✅ Bot ishlayapti (Koyeb uchun health check)'));
const PORT = process.env.PORT || 8080;
http.createServer(app).listen(PORT, () => {
  console.log(`🌐 Server ${PORT}-portda ishlayapti...`);
});

// 🔹 /start komandasi
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(
    chatId,
    "Salom! Siz ish qidiryapsizmi yoki ishchi izlayapsizmi?",
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: "👷‍♂️ Ish qidiryapman", callback_data: "need_job" }],
          [{ text: "🏢 Ishchi izlayapman", callback_data: "need_worker" }]
        ]
      }
    }
  );
});

// 🔹 Callback querylar
bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;
  const data = query.data;

  // Ish turi tanlanganda
  if (data === 'need_job' || data === 'need_worker') {
    await bot.answerCallbackQuery(query.id, { text: 'Boshlaymiz!' });
    users[chatId] = { type: data, answers: {}, step: 0 };
    return bot.sendMessage(chatId, data === 'need_job' ? "Ismingizni yozing:" : "Kompaniya nomini yozing:");
  }

  // Tasdiqlash
  if (data.startsWith('approve_')) {
    await bot.answerCallbackQuery(query.id, { text: 'E’lon joylanmoqda...' }).catch(() => {});
    const targetChat = data.split('_')[1];
    const user = users[targetChat];
    if (!user) return;

    const { type, answers } = user;
    let post = '';

    if (type === 'need_job') {
      post = `
📢 *ISH QIDIRUVCHI*:
👤 Ism: ${answers.name}
🕓 Yosh: ${answers.age}
💼 Soha: ${answers.field}
🧠 Tajriba: ${answers.experience}
📍 Shahar: ${answers.location}
💰 Maosh kutyapti: ${answers.salary}
📝 Izoh: ${answers.about}
📞 Aloqa: ${answers.contact}`;
    } else {
      post = `
📢 *ISH BERUVCHI*:
🏢 Kompaniya nomi: ${answers.name}
💼 Soha: ${answers.field}
📍 Manzil: ${answers.address}
🕒 Ish vaqti / sharoit: ${answers.schedule}
💰 Maosh: ${answers.salary}
📝 Kompaniya haqida: ${answers.about}
📞 Aloqa: ${answers.contact}`;
    }

    await bot.sendMessage(channel, post.trim(), { parse_mode: 'Markdown' });
    await bot.sendMessage(targetChat, "✅ E’loningiz kanalga joylandi!");
    await bot.sendMessage(adminId, "E’lon kanalga joylandi ✅");
    delete users[targetChat];
    return;
  }

  // Rad etish
  if (data.startsWith('reject_')) {
    await bot.answerCallbackQuery(query.id, { text: 'E’lon rad etildi ❌' }).catch(() => {});
    const targetChat = data.split('_')[1];
    await bot.sendMessage(targetChat, "❌ E’loningiz rad etildi.");
    await bot.sendMessage(adminId, "E’lon rad etildi ❌");
    delete users[targetChat];
    return;
  }
});

// 🔹 Asosiy xabarlar
bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const user = users[chatId];
  if (!user) return;

  const text = msg.text;
  const { type, step, answers } = user;

  // Ish qidiruvchi uchun savollar
  if (type === 'need_job') {
    const steps = [
      "Ismingizni yozing:",
      "Yoshingizni kiriting:",
      "Qaysi sohada ish qidiryapsiz?",
      "Tajribangiz haqida yozing:",
      "Qaysi hududdansiz?",
      "Qancha maosh kutyapsiz?",
      "Aloqa raqamingiz, username:",
      "O'zingiz haqingizda qisqacha yozing:"
    ];
    const keys = ["name", "age", "field", "experience", "location", "salary", "contact", "about"];

    answers[keys[step]] = text;
    user.step++;

    if (user.step < steps.length) {
      await bot.sendMessage(chatId, steps[user.step]);
    } else {
      await bot.sendMessage(chatId, "Rahmat! E’loningiz tekshirish uchun yuborildi ✅");
      await bot.sendMessage(adminId,
        `📝 *Yangi ish qidiruvchi e’loni:*\n\n` +
        `👤 Ism: ${answers.name}\n` +
        `🕓 Yosh: ${answers.age}\n` +
        `💼 Soha: ${answers.field}\n` +
        `🧠 Tajriba: ${answers.experience}\n` +
        `📍 Hudud: ${answers.location}\n` +
        `💰 Maosh: ${answers.salary}\n` +
        `📞 Aloqa: ${answers.contact}\n` +
        `📝 Izoh: ${answers.about}`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: "✅ Tasdiqlash", callback_data: `approve_${chatId}` },
                { text: "❌ Rad etish", callback_data: `reject_${chatId}` }
              ]
            ]
          }
        }
      );
    }
  }

  // Ish beruvchi uchun savollar
  else if (type === 'need_worker') {
    const steps = [
      "Kompaniya nomini yozing:",
      "Qaysi sohada ishchi kerak?",
      "Manzilni kiriting:",
      "Ish vaqti yoki sharoit haqida yozing:",
      "Qancha maosh taklif qilasiz?",
      "Aloqa raqamingiz, username:",
      "Kompaniya haqida qisqacha yozing:"
    ];
    const keys = ["name", "field", "address", "schedule", "salary", "contact", "about"];

    answers[keys[step]] = text;
    user.step++;

    if (user.step < steps.length) {
      await bot.sendMessage(chatId, steps[user.step]);
    } else {
      await bot.sendMessage(chatId, "Rahmat! E’loningiz tekshirish uchun yuborildi ✅");
      await bot.sendMessage(adminId,
        `📝 *Yangi ish beruvchi e’loni:*\n\n` +
        `🏢 Kompaniya nomi: ${answers.name}\n` +
        `💼 Soha: ${answers.field}\n` +
        `📍 Manzil: ${answers.address}\n` +
        `🕒 Ish sharoiti: ${answers.schedule}\n` +
        `💰 Maosh: ${answers.salary}\n` +
        `📞 Aloqa: ${answers.contact}\n` +
        `📝 Kompaniya haqida: ${answers.about}`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: "✅ Tasdiqlash", callback_data: `approve_${chatId}` },
                { text: "❌ Rad etish", callback_data: `reject_${chatId}` }
              ]
            ]
          }
        }
      );
    }
  }
});
