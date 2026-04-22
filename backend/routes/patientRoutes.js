const express = require('express');
const router = express.Router();
const controller = require('../controllers/patientController');

router.post('/', controller.createPatient);
router.get('/', controller.getPatients);
router.get('/reminders', controller.getReminders);
router.put('/:id', controller.updatePatient);
router.post('/send/:id', controller.sendManualReminder);
module.exports = router;