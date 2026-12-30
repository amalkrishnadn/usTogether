import Event from '../models/eventModel.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import {
  emitWorkspaceEvent,
  validateWorkspaceMembers,
} from '../utils/workspaceHelpers.js';

const POPULATE_FIELDS = [
  { path: 'participants', select: 'name email avatar' },
  { path: 'createdBy', select: 'name email avatar' },
];

// @desc    Get workspace events (optionally filtered by date range & category)
// @route   GET /api/events
// @access  Private (Workspace member)
export const getEvents = async (req, res, next) => {
  try {
    const { start, end, category } = req.query;
    const filter = { workspaceId: req.workspaceId };

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (start && end) {
      const rangeStart = new Date(start);
      const rangeEnd = new Date(end);
      if (!Number.isNaN(rangeStart.getTime()) && !Number.isNaN(rangeEnd.getTime())) {
        filter.startDate = { $lte: rangeEnd };
        filter.endDate = { $gte: rangeStart };
      }
    }

    const events = await Event.find(filter)
      .populate(POPULATE_FIELDS)
      .sort({ startDate: 1 });

    return res.status(200).json({
      success: true,
      events,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a shared calendar event
// @route   POST /api/events
// @access  Private (Workspace member)
export const createEvent = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const {
      title,
      description,
      location,
      startDate,
      endDate,
      allDay,
      participants,
      category,
    } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate || startDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid start or end date.',
      });
    }

    if (end < start) {
      return res.status(400).json({
        success: false,
        message: 'End date must be on or after the start date.',
      });
    }

    const memberCheck = validateWorkspaceMembers(
      participants,
      req.workspace,
      req.user._id,
      'Please select at least one participant.'
    );
    if (!memberCheck.valid) {
      return res.status(400).json({
        success: false,
        message: memberCheck.message,
      });
    }

    const event = await Event.create({
      workspaceId: req.workspaceId,
      title: title.trim(),
      description: description ? description.trim() : '',
      location: location ? location.trim() : '',
      startDate: start,
      endDate: end,
      allDay: Boolean(allDay),
      participants: memberCheck.members,
      category: category || 'Personal',
      createdBy: req.user._id,
    });

    const populated = await Event.findById(event._id).populate(POPULATE_FIELDS);
    emitWorkspaceEvent(req.workspaceId, 'event:created', populated);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'created',
      entityType: 'event',
      entityId: event._id,
      entityTitle: event.title,
      message: `${req.user.name.split(' ')[0]} scheduled event "${event.title}".`,
    });

    return res.status(201).json({
      success: true,
      message: 'Event created.',
      event: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a calendar event (equal permissions for both partners)
// @route   PUT /api/events/:id
// @access  Private (Workspace member)
export const updateEvent = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const event = await Event.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found in your workspace.',
      });
    }

    const {
      title,
      description,
      location,
      startDate,
      endDate,
      allDay,
      participants,
      category,
    } = req.body;

    if (participants !== undefined) {
      const memberCheck = validateWorkspaceMembers(
        participants,
        req.workspace,
        req.user._id,
        'Please select at least one participant.'
      );
      if (!memberCheck.valid) {
        return res.status(400).json({
          success: false,
          message: memberCheck.message,
        });
      }
      event.participants = memberCheck.members;
    }

    const nextStart = startDate !== undefined ? new Date(startDate) : event.startDate;
    const nextEnd = endDate !== undefined ? new Date(endDate) : event.endDate;

    if (Number.isNaN(nextStart.getTime()) || Number.isNaN(nextEnd.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid start or end date.',
      });
    }

    if (nextEnd < nextStart) {
      return res.status(400).json({
        success: false,
        message: 'End date must be on or after the start date.',
      });
    }

    if (title !== undefined) event.title = title.trim();
    if (description !== undefined) event.description = description.trim();
    if (location !== undefined) event.location = location.trim();
    if (allDay !== undefined) event.allDay = Boolean(allDay);
    if (category !== undefined) event.category = category;
    event.startDate = nextStart;
    event.endDate = nextEnd;

    await event.save();

    const populated = await Event.findById(event._id).populate(POPULATE_FIELDS);
    emitWorkspaceEvent(req.workspaceId, 'event:updated', populated);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'updated',
      entityType: 'event',
      entityId: event._id,
      entityTitle: event.title,
      message: `${req.user.name.split(' ')[0]} updated event "${event.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Event updated.',
      event: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a calendar event
// @route   DELETE /api/events/:id
// @access  Private (Workspace member)
export const deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found in your workspace.',
      });
    }

    emitWorkspaceEvent(req.workspaceId, 'event:deleted', { _id: event._id });

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'deleted',
      entityType: 'event',
      entityId: event._id,
      entityTitle: event.title,
      message: `${req.user.name.split(' ')[0]} removed event "${event.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Event deleted.',
      eventId: event._id,
    });
  } catch (error) {
    next(error);
  }
};
