'use client'

import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { UserPlus, UserMinus, Share2, Trophy } from 'lucide-react'
import { toggleFollow } from '@/app/portfolio/social-actions'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'

interface SocialStatsProps {
  username: string
  avatar?: string
  followers: number
  following: number
  rank: number | null
  isFollowing: boolean
  isOwnProfile: boolean
}

export function SocialStats({
  username,
  avatar,
  followers: initialFollowers,
  following,
  rank,
  isFollowing: initialIsFollowing,
  isOwnProfile,
}: SocialStatsProps) {
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing)
  const [followers, setFollowers] = useState(initialFollowers)
  const [isPending, startTransition] = useTransition()

  const handleFollowToggle = async () => {
    startTransition(async () => {
      const result = await toggleFollow(username)

      if (result.success) {
        setIsFollowing(result.isFollowing)
        // Update follower count optimistically
        setFollowers((prev) => (result.isFollowing ? prev + 1 : prev - 1))
        toast.success(result.isFollowing ? 'Following' : 'Unfollowed', {
          description: result.isFollowing
            ? `You are now following @${username}`
            : `You unfollowed @${username}`,
        })
      } else {
        toast.error('Error', {
          description: result.error ?? 'Failed to update follow status',
        })
      }
    })
  }

  const handleShare = async () => {
    const profileUrl = `${window.location.origin}/portfolio/${username}`
    try {
      await navigator.clipboard.writeText(profileUrl)
      toast.success('Link copied', {
        description: 'Profile link copied to clipboard',
      })
    } catch (error) {
      toast.error('Error', {
        description: 'Failed to copy link',
      })
    }
  }

  // Get initials for avatar fallback
  const initials = username.slice(0, 2).toUpperCase()

  return (
    <Card className="bg-card border-border p-4">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="w-16 h-16">
          <AvatarImage src={avatar} />
          <AvatarFallback className="bg-primary text-primary-foreground text-lg font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold text-foreground mb-1">
            @{username}
          </h2>
          <div className="flex items-center gap-4 text-sm">
            <button className="hover:text-foreground transition-colors">
              <span className="font-semibold text-foreground">{followers}</span>
              <span className="text-muted-foreground ml-1">Followers</span>
            </button>
            <button className="hover:text-foreground transition-colors">
              <span className="font-semibold text-foreground">{following}</span>
              <span className="text-muted-foreground ml-1">Following</span>
            </button>
            {rank !== null && (
              <div className="flex items-center gap-1 text-muted-foreground">
                <Trophy className="w-4 h-4" />
                <span className="font-semibold text-foreground">#{rank}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-2 w-full justify-center sm:w-auto sm:justify-start">
          {!isOwnProfile && (
            <Button
              variant={isFollowing ? 'outline' : 'default'}
              size="sm"
              onClick={handleFollowToggle}
              disabled={isPending}
            >
              {isFollowing ? (
                <>
                  <UserMinus className="w-4 h-4 mr-1" />
                  Unfollow
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 mr-1" />
                  Follow
                </>
              )}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="w-4 h-4 mr-1" />
            Share
          </Button>
        </div>
      </div>
    </Card>
  )
}
