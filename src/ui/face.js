const h = require('./h');
const { list, isPhoto } = require('../avatars');
const chars = require('../chars'), jobs = require('../jobs');
const { JOBS } = require('../profile');
// สิ่งที่วาดในกรอบหน้าผู้เล่น: ชุดอาชีพที่ใส่ รูปที่ใส่เอง ตัวละครพื้นฐาน หรืออีโมจิ
module.exports = (av, job) => {
  if (JOBS[job]) return h('img', { class: 'char job', src: jobs[JOBS[job]], alt: '' });
  if (isPhoto(av)) return h('img', { class: 'photo', src: av, alt: '' });
  const v = list[av];
  return v?.startsWith('char:') ? h('img', { class: 'char', src: chars[v.slice(5)], alt: '' }) : v ?? '?';
};
