import Note from '../models/noteModel.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';

const POPULATE_FIELDS = [
  { path: 'createdBy', select: 'name email avatar' },
  { path: 'updatedBy', select: 'name email avatar' },
];

// @desc    Get all shared notes in the workspace
// @route   GET /api/notes
// @access  Private (Workspace member)
export const getNotes = async (req, res, next) => {
  try {
    const notes = await Note.find({ workspaceId: req.workspaceId })
      .populate(POPULATE_FIELDS)
      .sort({ pinned: -1, updatedAt: -1 });

    return res.status(200).json({
      success: true,
      notes,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a shared note
// @route   POST /api/notes
// @access  Private (Workspace member)
export const createNote = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { title, content, pinned } = req.body;

    const note = await Note.create({
      workspaceId: req.workspaceId,
      title: title.trim(),
      content: content ? content.trim() : '',
      pinned: Boolean(pinned),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    const populated = await Note.findById(note._id).populate(POPULATE_FIELDS);
    emitWorkspaceEvent(req.workspaceId, 'note:created', populated);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'created',
      entityType: 'note',
      entityId: note._id,
      entityTitle: note.title,
      message: `${req.user.name.split(' ')[0]} wrote shared note "${note.title}".`,
    });

    return res.status(201).json({
      success: true,
      message: 'Note created.',
      note: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a shared note (equal permissions)
// @route   PUT /api/notes/:id
// @access  Private (Workspace member)
export const updateNote = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const note = await Note.findOne({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found in your workspace.',
      });
    }

    const { title, content, pinned } = req.body;
    if (title !== undefined) note.title = title.trim();
    if (content !== undefined) note.content = content.trim();
    if (pinned !== undefined) note.pinned = Boolean(pinned);
    note.updatedBy = req.user._id;

    await note.save();

    const populated = await Note.findById(note._id).populate(POPULATE_FIELDS);
    emitWorkspaceEvent(req.workspaceId, 'note:updated', populated);

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'updated',
      entityType: 'note',
      entityId: note._id,
      entityTitle: note.title,
      message: `${req.user.name.split(' ')[0]} updated note "${note.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Note updated.',
      note: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a shared note
// @route   DELETE /api/notes/:id
// @access  Private (Workspace member)
export const deleteNote = async (req, res, next) => {
  try {
    const note = await Note.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspaceId,
    });

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found in your workspace.',
      });
    }

    emitWorkspaceEvent(req.workspaceId, 'note:deleted', { _id: note._id });

    await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members,
      actor: req.user._id,
      action: 'deleted',
      entityType: 'note',
      entityId: note._id,
      entityTitle: note.title,
      message: `${req.user.name.split(' ')[0]} deleted note "${note.title}".`,
    });

    return res.status(200).json({
      success: true,
      message: 'Note deleted.',
      noteId: note._id,
    });
  } catch (error) {
    next(error);
  }
};
