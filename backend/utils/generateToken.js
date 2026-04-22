module.exports = function generateToken(name) {
  return name.substring(0,4).toUpperCase() + Math.floor(Math.random()*10000);
};