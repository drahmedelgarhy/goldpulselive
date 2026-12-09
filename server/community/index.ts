export * from './types';

export {
  getCommunityDataDir,
  getCommunityDbPath,
  getCommunityBackupDir,
  assertNotInsideReplaceableDeployDir,
  getCommunityDb,
  checkpointCommunityDb,
  checkpointAndCloseCommunityDb,
  runInCommunityTransaction,
  createCommunityBackup,
  listCommunityBackups,
  restoreCommunityBackup,
  getCommunityDbHealth,
  applyCommunityMigrations,
  rollbackLastCommunityMigration,
  getCommunityMigrationStatus,
} from './db';

export {
  createCommunityRateLimiter,
  resetCommunityRateLimiters,
} from './rateLimiter';

export {
  getCommunityPublicUploadsRoot,
  getCommunityPrivateDmMediaDir,
  detectGenuineCommunityImageFormat,
  saveCommunityImage,
  savePrivateDmImage,
  resolvePrivateDmMediaFilePath,
  removePrivateDmMediaFileSafely,
  isStrictCommunityPostImageUrl,
  isStrictCommunityPostThumbUrl,
  removeCommunityUploadedFileSafely,
} from './mediaService';

export { encryptDmText, decryptDmText, resetDmEncryptionKeyCache } from './dmCrypto';
export { registerDmSseClient, emitDmEvent, getActiveDmSseClientCount } from './dmRealtimeBus';
export {
  blockUser,
  unblockUser,
  listBlockedUsers,
  getBlockPairStatusInDb,
  updateMyDmPolicy,
  getOrStartDmConversation,
  getDmUnreadSummary,
  listDmConversations,
  listDmMessages,
  uploadDmPrivateImage,
  resolveAuthorizedDmMedia,
  sendDirectMessage,
  acceptDmRequest,
  declineDmRequest,
  markDmConversationRead,
  setDmConversationMute,
  emitDmTypingIndicator,
  deleteOwnDmMessage,
  submitDmReport,
  listAdminDmReports,
  adminResolveDmReport,
} from './dmService';

export {
  initCommunityModule,
  setCommunityNotificationHandler,
  dispatchCommunityNotification,
  syncCommunityProfileFromAuthUser,
  ensureActiveCommunityProfile,
  getMyCommunityProfile,
  getPublicProfileByUsername,
  getPublicProfileByUserId,
  updateMyCommunityProfile,
  searchPublicProfiles,
  getIndependentRelationshipState,
  getIndependentRelationshipStateInDb,
  areUsersFriendsInDb,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend,
  listFriends,
  listIncomingFriendRequests,
  listOutgoingFriendRequests,
  followUser,
  unfollowUser,
  listFollowers,
  listFollowing,
  purgeOrAnonymizeUserCommunityData,
  sanitizePlainText,
  sanitizeNullableText,
  validateSafeMediaUrl,
} from './communityService';

export {
  sanitizeMultilinePostText,
  extractSafeHashtags,
  encodeFeedCursor,
  decodeFeedCursor,
  createPost,
  getPostBySlugOrId,
  updatePost,
  deletePost,
  getCommunityFeed,
  togglePostLike,
  recordPostShare,
  listPostComments,
  createComment,
  updateComment,
  deleteComment,
  toggleCommentLike,
  submitCommunityReport,
  listAdminCommunityReports,
  listAdminCommunityPosts,
  listAdminModerationLogs,
  adminModerateCommunityContent,
} from './postsService';

export {
  resolveCommunityRouteSeo,
  renderCommunitySemanticHtml,
  getCommunitySitemapData,
} from './communitySeoHelper';

export { communityRouter } from './communityRouter';
