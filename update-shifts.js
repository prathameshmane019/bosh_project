import 'dotenv/config'
import sqlite3 from 'better-sqlite3'

const dbUrl = process.env.DATABASE_URL || 'file:./resources/database/data.db'
const dbFile = dbUrl.replace('file:', '').replace(/[?#].*/,'')
const db = new sqlite3(dbFile)

// Update shifts with correct times
const shifts = [
  { shiftNo: 1, label: 'Morning', startHour: 6, startMin: 1, endHour: 15, endMin: 0 },
  { shiftNo: 2, label: 'Afternoon', startHour: 15, startMin: 1, endHour: 23, endMin: 0 },
  { shiftNo: 3, label: 'Night', startHour: 23, startMin: 1, endHour: 7, endMin: 0 },
]

try {
  db.exec('BEGIN TRANSACTION')
  
  for (const shift of shifts) {
    db.prepare(`
      UPDATE shift_def 
      SET label = ?, start_hour = ?, start_min = ?, end_hour = ?, end_min = ?
      WHERE shift_no = ?
    `).run(
      shift.label,
      shift.startHour,
      shift.startMin,
      shift.endHour,
      shift.endMin,
      shift.shiftNo
    )
  }
  
  db.exec('COMMIT')
  console.log('✔ Shifts updated successfully')
  console.log('✔ Morning: 6:01 AM to 3:00 PM')
  console.log('✔ Afternoon: 3:01 PM to 11:00 PM')
  console.log('✔ Night: 11:01 PM to 7:00 AM')
} catch (error) {
  db.exec('ROLLBACK')
  console.error('Error updating shifts:', error.message)
  process.exit(1)
} finally {
  db.close()
}
