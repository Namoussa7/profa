package com.profa.review;

import jakarta.persistence.*;
import java.time.*;
import java.util.*;

@Entity
@Table(name = "reviews")
public class Review {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID bookingId;
    UUID authorId;
    /** Teacher's user id. */
    UUID teacherId;
    /** Overall mark, 1 to 5. */
    int rating;
    @Column(length = 2000) String comment;
    /** Detailed marks, 1 to 5, optional (older reviews have none). */
    Integer pedagogy;
    Integer punctuality;
    Integer communication;
    Integer progress;
    Boolean wouldRecommend;
    /** PARENT or ELEVE: who filled in the form from the family account. */
    String reviewer = "PARENT";
    @Column(length = 2000) String teacherReply;
    Instant teacherRepliedAt;
    Instant createdAt = Instant.now();

    public UUID getId(){return id;}
    public UUID getBookingId(){return bookingId;} public void setBookingId(UUID v){bookingId=v;}
    public UUID getAuthorId(){return authorId;} public void setAuthorId(UUID v){authorId=v;}
    public UUID getTeacherId(){return teacherId;} public void setTeacherId(UUID v){teacherId=v;}
    public int getRating(){return rating;} public void setRating(int v){rating=v;}
    public String getComment(){return comment;} public void setComment(String v){comment=v;}
    public Integer getPedagogy(){return pedagogy;} public void setPedagogy(Integer v){pedagogy=v;}
    public Integer getPunctuality(){return punctuality;} public void setPunctuality(Integer v){punctuality=v;}
    public Integer getCommunication(){return communication;} public void setCommunication(Integer v){communication=v;}
    public Integer getProgress(){return progress;} public void setProgress(Integer v){progress=v;}
    public Boolean getWouldRecommend(){return wouldRecommend;} public void setWouldRecommend(Boolean v){wouldRecommend=v;}
    public String getReviewer(){return reviewer;} public void setReviewer(String v){reviewer=v;}
    public String getTeacherReply(){return teacherReply;} public void setTeacherReply(String v){teacherReply=v;}
    public Instant getTeacherRepliedAt(){return teacherRepliedAt;} public void setTeacherRepliedAt(Instant v){teacherRepliedAt=v;}
    public Instant getCreatedAt(){return createdAt;}
}
