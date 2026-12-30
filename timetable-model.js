var TileTimetable = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/timetable-model.ts
	var EMPTY_CELL = Object.freeze({
		subject: "",
		source: "default",
		room: "",
		teacher: ""
	});
	function getCellKey(period, dayIndex) {
		return `${period}_${dayIndex}`;
	}
	function createTimetableStore() {
		let cells = /* @__PURE__ */ new Map();
		return {
			get(period, dayIndex) {
				return cells.get(getCellKey(period, dayIndex)) || EMPTY_CELL;
			},
			set(period, dayIndex, patch) {
				const next = {
					...this.get(period, dayIndex),
					...patch
				};
				cells.set(getCellKey(period, dayIndex), next);
				return next;
			},
			renamePeriod(from, to) {
				for (let dayIndex = 0; dayIndex < 5; dayIndex += 1) {
					const previous = cells.get(getCellKey(from, dayIndex));
					cells.delete(getCellKey(from, dayIndex));
					if (previous) cells.set(getCellKey(to, dayIndex), previous);
					else cells.delete(getCellKey(to, dayIndex));
				}
			},
			snapshot() {
				return new Map(cells);
			}
		};
	}
	function hasAnySubject(ranges, timetable) {
		return ranges.some((item) => [
			0,
			1,
			2,
			3,
			4
		].some((dayIndex) => Boolean(timetable.get(item.name, dayIndex).subject)));
	}
	function resolveCellInfo(cell, saved, classrooms, teachers) {
		const fromNeis = cell.source === "neis";
		return {
			room: saved.room || (fromNeis ? cell.room : "") || classrooms[cell.subject] || "",
			teacher: saved.teacher || (fromNeis ? cell.teacher : "") || teachers[cell.subject] || ""
		};
	}
	function parseTimeRange(input) {
		if (!input) return null;
		const match = input.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
		if (!match) return null;
		const [, h1, m1, h2, m2] = match.map(Number);
		if (h1 > 23 || m1 > 59 || h2 > 23 || m2 > 59) return null;
		if (h2 * 60 + m2 <= h1 * 60 + m1) return null;
		const pad = (value) => String(value).padStart(2, "0");
		return {
			start: `${pad(h1)}:${pad(m1)}`,
			end: `${pad(h2)}:${pad(m2)}`
		};
	}
	function toMinutes(timeText) {
		const [hour, minute] = timeText.split(":").map(Number);
		return hour * 60 + minute;
	}
	function format12Hour(timeText) {
		const [hourText, minute] = timeText.split(":");
		const hour = Number(hourText);
		return `${hour < 12 ? "오전" : "오후"} ${hour % 12 === 0 ? 12 : hour % 12}:${minute}`;
	}
	function formatRelativeDuration(diffMinutes, suffix) {
		const rawSeconds = diffMinutes * 60;
		const nearestSecond = Math.round(rawSeconds);
		const totalSeconds = Math.max(0, Math.abs(rawSeconds - nearestSecond) < 1e-7 ? nearestSecond : Math.ceil(rawSeconds));
		const days = Math.floor(totalSeconds / 86400);
		const hours = Math.floor(totalSeconds % 86400 / 3600);
		const minutes = Math.floor(totalSeconds % 3600 / 60);
		const parts = [];
		if (days > 0) parts.push(`${days}일`);
		if (hours > 0) parts.push(`${hours}시간`);
		if (minutes > 0) parts.push(`${minutes}분`);
		parts.push(`${String(totalSeconds % 60).padStart(2, "0")}초`);
		return `${parts.join(" ")} ${suffix}`;
	}
	function formatScheduleDuration(item) {
		if (!item?.start || !item?.end) return "";
		const durationMinutes = Math.max(0, Math.round(toMinutes(item.end) - toMinutes(item.start)));
		const hours = Math.floor(durationMinutes / 60);
		const minutes = durationMinutes % 60;
		if (hours > 0 && minutes > 0) return `${hours}시간 ${minutes}분`;
		if (hours > 0) return `${hours}시간`;
		return `${minutes}분`;
	}
	function formatRemainingTime(diffMinutes) {
		return diffMinutes <= 0 ? "곧 종료" : formatRelativeDuration(diffMinutes, "남음");
	}
	function formatBeforeSchoolTime(diffMinutes) {
		return diffMinutes <= 0 ? "곧 시작" : formatRelativeDuration(diffMinutes, "전");
	}
	function getScheduleItemForDay(item, dayOfWeek) {
		if (!item) return null;
		const override = item.dayRanges?.[String(dayOfWeek)];
		if (!override || !parseTimeRange(`${override.start} - ${override.end}`)) return { ...item };
		return {
			...item,
			start: override.start,
			end: override.end
		};
	}
	function getScheduleRangesForDay(ranges, dayOfWeek) {
		return ranges.map((item) => getScheduleItemForDay(item, dayOfWeek)).sort((a, b) => a.start.localeCompare(b.start));
	}
	function getNextSchoolStartDiffMinutes(ranges, now) {
		for (let offset = 1; offset <= 7; offset += 1) {
			const nextDate = new Date(now);
			nextDate.setDate(now.getDate() + offset);
			const day = nextDate.getDay();
			if (!(day >= 1 && day <= 5)) continue;
			const dayStartMinutes = toMinutes(getScheduleRangesForDay(ranges, day)[0].start);
			nextDate.setHours(Math.floor(dayStartMinutes / 60), dayStartMinutes % 60, 0, 0);
			const diffMinutes = (nextDate.getTime() - now.getTime()) / 6e4;
			if (diffMinutes > 0) return diffMinutes;
		}
		return null;
	}
	function formatNextSchoolStart(ranges, now, currentMinutes, dayOfWeek) {
		const dayStartMinutes = toMinutes(getScheduleRangesForDay(ranges, dayOfWeek)[0].start);
		if (dayOfWeek >= 1 && dayOfWeek <= 5 && currentMinutes < dayStartMinutes) return formatBeforeSchoolTime(dayStartMinutes - currentMinutes);
		const diff = getNextSchoolStartDiffMinutes(ranges, now);
		return diff !== null ? formatRelativeDuration(diff, "전") : "일과 시간 아님";
	}
	function getCurrentSchedule(ranges, minutesNow, dayOfWeek) {
		const daySchedule = getScheduleRangesForDay(ranges, dayOfWeek);
		const current = daySchedule.find((item) => minutesNow >= toMinutes(item.start) && minutesNow < toMinutes(item.end));
		if (current) return {
			...current,
			type: "schedule"
		};
		for (let i = 0; i < daySchedule.length - 1; i += 1) {
			const { end } = daySchedule[i];
			const { start } = daySchedule[i + 1];
			if (minutesNow >= toMinutes(end) && minutesNow < toMinutes(start)) return {
				name: "쉬는시간",
				start: end,
				end: start,
				type: "break"
			};
		}
		return null;
	}
	function getNextScheduleAfter(ranges, minutesNow, dayOfWeek) {
		const next = getScheduleRangesForDay(ranges, dayOfWeek).find((item) => minutesNow < toMinutes(item.start));
		return next ? {
			...next,
			type: "schedule"
		} : null;
	}
	function getScheduleProgress(item, minutesNow) {
		const end = toMinutes(item.end);
		const duration = end - toMinutes(item.start);
		if (duration <= 1) return 0;
		const progress = (duration - Math.max(1, Math.min(duration, Math.ceil(end - minutesNow)))) / (duration - 1) * 100;
		return Math.max(0, Math.min(100, progress));
	}
	function getDayScheduleEnd(ranges, timetable, dayOfWeek) {
		if (!(dayOfWeek >= 1 && dayOfWeek <= 5)) return null;
		let latestEnd = null;
		ranges.forEach((item) => {
			if (!(item.merged ? item.name !== "석식" : Boolean(timetable.get(item.name, dayOfWeek - 1).subject))) return;
			const { end } = getScheduleItemForDay(item, dayOfWeek);
			if (!latestEnd || end > latestEnd) latestEnd = end;
		});
		return latestEnd;
	}
	function getCurrentSubjectAndRoom(ranges, timetable, current, dayOfWeek, resolveRoom) {
		if (!current) return {
			subject: "일과 시간 아님",
			room: "일과 시간 아님"
		};
		if (current.type === "break") {
			const nextItem = getNextScheduleAfter(ranges, toMinutes(current.start), dayOfWeek);
			const next = nextItem && !nextItem.merged ? getCurrentSubjectAndRoom(ranges, timetable, nextItem, dayOfWeek, resolveRoom) : null;
			return {
				subject: "쉬는시간",
				room: next?.subject ? next.room : "미지정"
			};
		}
		if (current.merged) return {
			subject: current.name,
			room: "공통 일정"
		};
		if (!(dayOfWeek >= 1 && dayOfWeek <= 5)) return {
			subject: "",
			room: "일과 시간 아님"
		};
		const { subject } = timetable.get(current.name, dayOfWeek - 1);
		if (!subject) return {
			subject: "",
			room: "일과 시간 아님"
		};
		return {
			subject,
			room: resolveRoom(current.name, dayOfWeek - 1) || "미지정"
		};
	}
	exports.createTimetableStore = createTimetableStore;
	exports.format12Hour = format12Hour;
	exports.formatBeforeSchoolTime = formatBeforeSchoolTime;
	exports.formatNextSchoolStart = formatNextSchoolStart;
	exports.formatRelativeDuration = formatRelativeDuration;
	exports.formatRemainingTime = formatRemainingTime;
	exports.formatScheduleDuration = formatScheduleDuration;
	exports.getCellKey = getCellKey;
	exports.getCurrentSchedule = getCurrentSchedule;
	exports.getCurrentSubjectAndRoom = getCurrentSubjectAndRoom;
	exports.getDayScheduleEnd = getDayScheduleEnd;
	exports.getNextScheduleAfter = getNextScheduleAfter;
	exports.getScheduleItemForDay = getScheduleItemForDay;
	exports.getScheduleProgress = getScheduleProgress;
	exports.getScheduleRangesForDay = getScheduleRangesForDay;
	exports.hasAnySubject = hasAnySubject;
	exports.parseTimeRange = parseTimeRange;
	exports.resolveCellInfo = resolveCellInfo;
	exports.toMinutes = toMinutes;
	return exports;
})({});
