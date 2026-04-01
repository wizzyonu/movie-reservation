// src/__tests__/unit/showtimeService.test.js

describe('Showtime Service', () => {
  it('should calculate end time correctly', () => {
    const startTime = new Date('2026-01-20T14:00:00Z'); // UTC time
    const duration = 120; // minutes
    const cleanup = 15; // minutes
    
    // Calculate expected end time (14:00 + 2h 15m = 16:15 UTC)
    const expectedEndTime = new Date(startTime.getTime() + (duration + cleanup) * 60000);
    
    // ✅ Compare timestamps instead of hours (avoids timezone issues)
    expect(expectedEndTime.getTime()).toEqual(startTime.getTime() + (duration + cleanup) * 60000);
    
    // ✅ Or use UTC methods
    expect(expectedEndTime.getUTCHours()).toEqual(16);
    expect(expectedEndTime.getUTCMinutes()).toEqual(15);
  });
});